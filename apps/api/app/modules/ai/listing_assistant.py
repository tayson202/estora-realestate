import re
from typing import List, Optional
import uuid

from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.modules.ai.provider import record_ai_usage
from app.modules.properties.models import Property


class ListingAnalyzeRequest(BaseModel):
    raw_notes: str = Field(min_length=15, max_length=4000)
    city: Optional[str] = None
    price_egp: Optional[float] = None
    area_sqm: Optional[float] = None
    property_type: Optional[str] = None


def analyze_listing_draft(
    db: Session,
    payload: ListingAnalyzeRequest,
    user_id: Optional[uuid.UUID] = None,
) -> dict:
    notes = payload.raw_notes
    lower = notes.lower()

    detected_city = payload.city
    for c in ["New Cairo", "Sheikh Zayed", "North Coast", "New Administrative Capital", "Zamalek", "6th of October", "Mostakbal City"]:
        if c.lower() in lower:
            detected_city = c
            break

    detected_type = payload.property_type
    for t in ["villa", "penthouse", "duplex", "chalet", "apartment", "townhouse"]:
        if t in lower:
            detected_type = t
            break

    beds_m = re.search(r"(\d+)\s*(?:bed|bedroom|br)", lower)
    detected_bedrooms = int(beds_m.group(1)) if beds_m else None

    suggested_tags = []
    for tag in ["nile-view", "sea-view", "pool", "garden", "international-schools", "furnished", "golf", "installments"]:
        if tag.replace("-", " ") in lower or tag in lower:
            suggested_tags.append(tag)

    missing_fields = []
    if not detected_city:
        missing_fields.append("city")
    if not detected_type:
        missing_fields.append("property_type")
    if payload.price_egp is None:
        missing_fields.append("price_egp")
    if payload.area_sqm is None:
        missing_fields.append("area_sqm")
    if detected_bedrooms is None:
        missing_fields.append("bedrooms")

    city_label = detected_city or "Egypt"
    type_label = (detected_type or "residence").title()
    suggested_title = f"Architectural {type_label} · {city_label}"
    suggested_description = (
        f"Curated {type_label.lower()} offering refined spatial proportions in {city_label}. "
        f"{notes.strip().rstrip('.')}. Presented for private acquisition with verified ESTORA documentation."
    )
    suggested_description_ar = (
        f"{type_label} بمواصفات معمارية راقية في {city_label}. "
        f"متاح للمعاينة الخاصة والتملك مع توثيق كامل عبر إستورا."
    )

    # Duplicate detection against published listings
    possible_duplicates: List[dict] = []
    if detected_city:
        candidates = (
            db.query(Property)
            .filter(Property.city == detected_city, Property.deleted_at.is_(None))
            .limit(20)
            .all()
        )
        for c in candidates:
            area_close = payload.area_sqm and abs(c.area_sqm - payload.area_sqm) <= 15
            price_close = payload.price_egp and abs(float(c.price_egp) - payload.price_egp) <= payload.price_egp * 0.08
            if area_close and price_close:
                possible_duplicates.append(
                    {"id": str(c.id), "title": c.title, "price_egp": float(c.price_egp), "area_sqm": c.area_sqm}
                )

    record_ai_usage(
        db,
        user_id=user_id,
        workflow_name="ai_listing_assistant",
        provider="DeterministicListingIntelligence",
        model="estora-listing-intel-v1",
        latency_ms=14,
        prompt_tokens=len(notes.split()),
        completion_tokens=75,
    )

    return {
        "requires_human_review": True,
        "suggested_title": suggested_title,
        "suggested_description": suggested_description,
        "suggested_description_ar": suggested_description_ar,
        "extracted_attributes": {
            "city": detected_city,
            "property_type": detected_type,
            "bedrooms": detected_bedrooms,
        },
        "missing_fields": missing_fields,
        "suggested_tags": suggested_tags or ["luxury-residence", "verified-estora"],
        "possible_duplicates": possible_duplicates,
    }
