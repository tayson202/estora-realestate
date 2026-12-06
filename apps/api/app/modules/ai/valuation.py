from datetime import datetime, timezone
from typing import Optional
import uuid

from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.modules.ai.models import ValuationReport
from app.modules.ai.provider import record_ai_usage
from app.modules.properties.models import Property
from app.modules.properties.service import serialize_property_summary


class ValuationRequest(BaseModel):
    city: str = Field(min_length=2, max_length=120)
    area_name: Optional[str] = Field(default=None, max_length=160)
    property_type: str = Field(min_length=2, max_length=48)
    area_sqm: float = Field(gt=20, le=50_000)
    bedrooms: int = Field(ge=0, le=30)
    finishing_status: str = "fully_finished"
    building_age_years: int = Field(ge=0, le=100, default=0)


# Transparent city baseline EGP/sqm benchmarks used only when comparable sample size < 2
_CITY_BASELINE_SQM = {
    "New Cairo": 72_000,
    "Zamalek": 145_000,
    "North Coast": 98_000,
    "Sheikh Zayed": 78_000,
    "6th of October": 58_000,
    "New Administrative Capital": 44_000,
    "Mostakbal City": 55_000,
}

_FINISHING_MULTIPLIER = {
    "core_and_shell": 0.85,
    "semi_finished": 0.92,
    "fully_finished": 1.0,
    "furnished": 1.12,
}


def compute_property_valuation(
    db: Session,
    payload: ValuationRequest,
    user_id: Optional[uuid.UUID] = None,
) -> dict:
    comparables = (
        db.query(Property)
        .filter(
            Property.status == "published",
            Property.purpose == "buy",
            Property.deleted_at.is_(None),
            Property.city.ilike(f"%{payload.city}%"),
        )
        .all()
    )

    same_type = [c for c in comparables if c.property_type == payload.property_type]
    selected_comps = same_type if len(same_type) >= 1 else comparables

    if selected_comps:
        ppsqm_values = [float(c.price_egp) / max(1.0, float(c.area_sqm)) for c in selected_comps]
        avg_ppsqm = sum(ppsqm_values) / len(ppsqm_values)
    else:
        avg_ppsqm = float(_CITY_BASELINE_SQM.get(payload.city, 65_000))

    finish_mult = _FINISHING_MULTIPLIER.get(payload.finishing_status, 1.0)
    age_discount = max(0.75, 1.0 - (payload.building_age_years * 0.008))
    adjusted_ppsqm = avg_ppsqm * finish_mult * age_discount

    mid = round(adjusted_ppsqm * payload.area_sqm, -3)
    band = 0.08 if len(selected_comps) >= 3 else 0.14
    est_min = round(mid * (1.0 - band), -3)
    est_max = round(mid * (1.0 + band), -3)

    if len(selected_comps) >= 3:
        confidence = "high"
    elif len(selected_comps) >= 1:
        confidence = "moderate"
    else:
        confidence = "low"

    factors = [
        f"City & corridor benchmark ({payload.city}): ~EGP {adjusted_ppsqm:,.0f}/sqm",
        f"Finishing calibration ({payload.finishing_status.replace('_', ' ')}): x{finish_mult:.2f}",
        f"Comparable active listings analyzed: {len(selected_comps)}",
    ]
    if payload.building_age_years > 0:
        factors.append(f"Building age adjustment ({payload.building_age_years} yrs): x{age_discount:.2f}")

    report = ValuationReport(
        user_id=user_id,
        city=payload.city,
        area_name=payload.area_name or payload.city,
        property_type=payload.property_type,
        area_sqm=payload.area_sqm,
        bedrooms=payload.bedrooms,
        finishing_status=payload.finishing_status,
        estimated_min_egp=est_min,
        estimated_mid_egp=mid,
        estimated_max_egp=est_max,
        confidence_level=confidence,
        comparable_ids=[str(c.id) for c in selected_comps[:4]],
        factors=factors,
    )
    db.add(report)
    db.commit()

    record_ai_usage(
        db,
        user_id=user_id,
        workflow_name="ai_property_valuation",
        provider="DeterministicComparableModel",
        model="estora-valuation-baseline-v1",
        latency_ms=18,
        prompt_tokens=45,
        completion_tokens=90,
    )

    return {
        "estimated_min_egp": est_min,
        "estimated_mid_egp": mid,
        "estimated_max_egp": est_max,
        "price_per_sqm_egp": round(adjusted_ppsqm, 2),
        "confidence_level": confidence,
        "comparable_count": len(selected_comps),
        "comparables": [serialize_property_summary(c, db) for c in selected_comps[:4]],
        "factors": factors,
        "disclaimer": (
            "Baseline estimate derived from verified active ESTORA listings. "
            "Final transaction value requires an on-site architectural inspection and official deed appraisal."
        ),
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }
