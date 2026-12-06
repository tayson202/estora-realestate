from typing import List, Literal, Optional
import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.exceptions import NotFoundError
from app.modules.administration.models import (
    AuditLog,
    DuplicateReport,
    FraudReport,
    VerificationRequest,
)
from app.modules.agents.models import AgentProfile
from app.modules.ai.models import AIUsageLog
from app.modules.auth.dependencies import CurrentUserContext, get_current_user, require_roles
from app.modules.developers.models import Developer
from app.modules.properties.models import Property
from app.modules.users.models import Organization, User

router = APIRouter(prefix="/admin", tags=["Administration"])


class VerificationSubmitRequest(BaseModel):
    entity_type: Literal["agent", "agency", "developer"]
    document_urls: List[str] = Field(min_length=1)
    notes: Optional[str] = Field(default=None, max_length=1500)


class ModerationDecisionRequest(BaseModel):
    decision: Literal["approve", "reject"]
    notes: Optional[str] = Field(default=None, max_length=1500)


class ReportCreateRequest(BaseModel):
    property_id: uuid.UUID
    reason: str = Field(min_length=5, max_length=1500)
    category: Optional[str] = "inaccurate_listing"


def _log_audit(db: Session, actor_id: uuid.UUID, action: str, res_type: str, res_id: str, meta: dict) -> None:
    db.add(
        AuditLog(
            actor_user_id=actor_id,
            action=action,
            resource_type=res_type,
            resource_id=res_id,
            metadata_json=meta,
        )
    )


@router.post("/verifications/submit", status_code=201)
def submit_verification_request(
    payload: VerificationSubmitRequest,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer")),
    db: Session = Depends(get_db),
) -> dict:
    from app.core.ssrf import validate_safe_external_url

    for doc_url in payload.document_urls:
        validate_safe_external_url(doc_url, allow_relative=True)
    req = VerificationRequest(
        organization_id=ctx.organization_id,
        submitted_by_user_id=ctx.user.id,
        entity_type=payload.entity_type,
        document_urls=payload.document_urls,
        notes=payload.notes,
        status="pending",
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return {"id": str(req.id), "status": req.status}


@router.get("/verifications")
def list_verification_requests(
    ctx: CurrentUserContext = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[dict]:
    items = db.query(VerificationRequest).order_by(VerificationRequest.created_at.desc()).all()
    return [
        {
            "id": str(v.id),
            "organization_id": str(v.organization_id) if v.organization_id else None,
            "submitted_by_user_id": str(v.submitted_by_user_id),
            "entity_type": v.entity_type,
            "document_urls": v.document_urls,
            "notes": v.notes,
            "status": v.status,
            "created_at": v.created_at.isoformat(),
        }
        for v in items
    ]


@router.post("/verifications/{request_id}/decision")
def review_verification(
    request_id: uuid.UUID,
    payload: ModerationDecisionRequest,
    ctx: CurrentUserContext = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    req = db.query(VerificationRequest).filter(VerificationRequest.id == request_id).first()
    if not req:
        raise NotFoundError("VerificationRequest")

    req.status = "approved" if payload.decision == "approve" else "rejected"
    req.reviewed_by_user_id = ctx.user.id
    req.review_notes = payload.notes

    if req.status == "approved":
        user = db.query(User).filter(User.id == req.submitted_by_user_id).first()
        if user:
            user.is_verified = True
        if req.organization_id:
            org = db.query(Organization).filter(Organization.id == req.organization_id).first()
            if org:
                org.is_verified = True
            dev = db.query(Developer).filter(Developer.organization_id == req.organization_id).first()
            if dev:
                dev.is_verified = True
        ap = db.query(AgentProfile).filter(AgentProfile.user_id == req.submitted_by_user_id).first()
        if ap:
            ap.is_verified = True

    _log_audit(
        db,
        ctx.user.id,
        f"verification_{req.status}",
        "verification_request",
        str(req.id),
        {"entity_type": req.entity_type},
    )
    db.commit()
    return {"id": str(req.id), "status": req.status}


@router.get("/moderation/properties")
def list_pending_properties(
    _ctx: CurrentUserContext = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[dict]:
    props = (
        db.query(Property)
        .filter(Property.status.in_(["pending", "draft", "rejected"]), Property.deleted_at.is_(None))
        .order_by(Property.updated_at.desc())
        .all()
    )
    return [
        {
            "id": str(p.id),
            "title": p.title,
            "city": p.city,
            "price_egp": float(p.price_egp),
            "status": p.status,
            "organization_id": str(p.organization_id),
            "created_at": p.created_at.isoformat(),
        }
        for p in props
    ]


@router.post("/moderation/properties/{property_id}")
def moderate_property(
    property_id: uuid.UUID,
    payload: ModerationDecisionRequest,
    ctx: CurrentUserContext = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise NotFoundError("Property")
    if payload.decision == "approve":
        prop.status = "published"
        prop.is_verified = True
    else:
        prop.status = "rejected"
        prop.is_verified = False
    prop.moderation_notes = payload.notes
    _log_audit(
        db,
        ctx.user.id,
        f"property_{prop.status}",
        "property",
        str(prop.id),
        {"notes": payload.notes},
    )
    db.commit()
    return {"id": str(prop.id), "status": prop.status, "is_verified": prop.is_verified}


@router.get("/users")
def list_users_admin(
    _ctx: CurrentUserContext = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[dict]:
    users = db.query(User).filter(User.deleted_at.is_(None)).order_by(User.created_at.desc()).all()
    return [
        {
            "id": str(u.id),
            "email": u.email,
            "full_name": u.profile.full_name if u.profile else u.email,
            "role": u.role,
            "is_active": u.is_active,
            "is_verified": u.is_verified,
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@router.get("/organizations")
def list_orgs_admin(
    _ctx: CurrentUserContext = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[dict]:
    orgs = db.query(Organization).filter(Organization.deleted_at.is_(None)).all()
    return [
        {
            "id": str(o.id),
            "name": o.name,
            "org_type": o.org_type,
            "is_verified": o.is_verified,
            "created_at": o.created_at.isoformat(),
        }
        for o in orgs
    ]


@router.post("/reports/fraud", status_code=201)
def create_fraud_report(
    payload: ReportCreateRequest,
    ctx: CurrentUserContext = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    report = FraudReport(
        property_id=payload.property_id,
        reported_by_user_id=ctx.user.id,
        category=payload.category or "inaccurate_listing",
        details=payload.reason,
    )
    db.add(report)
    db.commit()
    return {"id": str(report.id), "status": report.status}


@router.get("/reports")
def list_reports_admin(
    _ctx: CurrentUserContext = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    dups = db.query(DuplicateReport).order_by(DuplicateReport.created_at.desc()).all()
    frauds = db.query(FraudReport).order_by(FraudReport.created_at.desc()).all()
    return {
        "duplicate_reports": [
            {"id": str(d.id), "property_id": str(d.property_id), "reason": d.reason, "status": d.status}
            for d in dups
        ],
        "fraud_reports": [
            {"id": str(f.id), "property_id": str(f.property_id) if f.property_id else None, "category": f.category, "details": f.details, "status": f.status}
            for f in frauds
        ],
    }


@router.get("/ai-usage")
def list_ai_usage_admin(
    _ctx: CurrentUserContext = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[dict]:
    logs = db.query(AIUsageLog).order_by(AIUsageLog.created_at.desc()).limit(100).all()
    return [
        {
            "id": str(log.id),
            "workflow_name": log.workflow_name,
            "provider": log.provider,
            "model": log.model,
            "latency_ms": log.latency_ms,
            "prompt_tokens": log.prompt_tokens,
            "completion_tokens": log.completion_tokens,
            "estimated_cost_usd": log.estimated_cost_usd,
            "status": log.status,
            "created_at": log.created_at.isoformat(),
        }
        for log in logs
    ]


@router.get("/audit-logs")
def list_audit_logs_admin(
    _ctx: CurrentUserContext = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[dict]:
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(100).all()
    return [
        {
            "id": str(a.id),
            "actor_user_id": str(a.actor_user_id) if a.actor_user_id else None,
            "action": a.action,
            "resource_type": a.resource_type,
            "resource_id": a.resource_id,
            "metadata": a.metadata_json,
            "created_at": a.created_at.isoformat(),
        }
        for a in logs
    ]
