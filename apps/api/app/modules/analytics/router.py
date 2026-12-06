from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.modules.ai.models import AIUsageLog
from app.modules.auth.dependencies import CurrentUserContext, require_roles
from app.modules.inquiries.models import Appointment, Lead
from app.modules.projects.models import Project
from app.modules.properties.models import Property
from app.modules.users.models import Organization, User

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/organization")
def get_organization_analytics(
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    prop_q = db.query(Property).filter(Property.deleted_at.is_(None))
    lead_q = db.query(Lead).filter(Lead.deleted_at.is_(None))
    appt_q = db.query(Appointment).filter(Appointment.deleted_at.is_(None))

    if ctx.user.role != "admin":
        prop_q = prop_q.filter(Property.organization_id == ctx.organization_id)
        lead_q = lead_q.filter(Lead.organization_id == ctx.organization_id)
        appt_q = appt_q.filter(Appointment.organization_id == ctx.organization_id)

    props = prop_q.all()
    total_views = sum(p.views_count for p in props)
    published_count = sum(1 for p in props if p.status == "published")
    pending_count = sum(1 for p in props if p.status == "pending")
    leads = lead_q.all()
    appts = appt_q.all()

    return {
        "total_listings": len(props),
        "published_listings": published_count,
        "pending_listings": pending_count,
        "total_views": total_views,
        "total_leads": len(leads),
        "active_appointments": sum(1 for a in appts if a.status in ("requested", "confirmed")),
        "lead_stages": {
            stage: sum(1 for ld in leads if ld.stage == stage)
            for stage in ["new", "contacted", "viewing_scheduled", "negotiating", "closed_won", "closed_lost"]
        },
    }


@router.get("/platform")
def get_platform_analytics(
    _ctx: CurrentUserContext = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    return {
        "total_users": db.query(func.count(User.id)).scalar() or 0,
        "total_organizations": db.query(func.count(Organization.id)).scalar() or 0,
        "total_properties": db.query(func.count(Property.id)).scalar() or 0,
        "published_properties": db.query(func.count(Property.id)).filter(Property.status == "published").scalar() or 0,
        "pending_moderation": db.query(func.count(Property.id)).filter(Property.status == "pending").scalar() or 0,
        "total_projects": db.query(func.count(Project.id)).scalar() or 0,
        "total_leads": db.query(func.count(Lead.id)).scalar() or 0,
        "total_ai_calls": db.query(func.count(AIUsageLog.id)).scalar() or 0,
    }
