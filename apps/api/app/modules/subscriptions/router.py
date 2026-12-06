import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.exceptions import ForbiddenError, NotFoundError
from app.modules.auth.dependencies import CurrentUserContext, require_roles
from app.modules.subscriptions.models import Subscription, SubscriptionPlan

router = APIRouter(prefix="/subscriptions", tags=["Subscriptions"])


@router.get("/plans")
def list_subscription_plans(db: Session = Depends(get_db)) -> list[dict]:
    plans = db.query(SubscriptionPlan).filter(SubscriptionPlan.is_active.is_(True)).all()
    return [
        {
            "id": str(p.id),
            "code": p.code,
            "name": p.name,
            "name_ar": p.name_ar,
            "target_role": p.target_role,
            "monthly_price_egp": float(p.monthly_price_egp),
            "max_active_listings": p.max_active_listings,
            "ai_credits_monthly": p.ai_credits_monthly,
            "features": p.features,
        }
        for p in plans
    ]


@router.get("/me")
def get_org_subscription(
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    if not ctx.organization_id:
        raise ForbiddenError("Organization context required")
    sub = db.query(Subscription).filter(Subscription.organization_id == ctx.organization_id).first()
    if not sub:
        return {"status": "none", "plan": None}
    plan = db.query(SubscriptionPlan).filter(SubscriptionPlan.id == sub.plan_id).first()
    return {
        "id": str(sub.id),
        "status": sub.status,
        "ai_credits_used": sub.ai_credits_used,
        "plan": {
            "id": str(plan.id),
            "code": plan.code,
            "name": plan.name,
            "monthly_price_egp": float(plan.monthly_price_egp),
            "max_active_listings": plan.max_active_listings,
            "ai_credits_monthly": plan.ai_credits_monthly,
        }
        if plan
        else None,
    }


@router.post("/select/{plan_id}")
def select_subscription_plan(
    plan_id: uuid.UUID,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    if not ctx.organization_id:
        raise ForbiddenError("Organization context required")
    plan = db.query(SubscriptionPlan).filter(SubscriptionPlan.id == plan_id).first()
    if not plan:
        raise NotFoundError("SubscriptionPlan")
    sub = db.query(Subscription).filter(Subscription.organization_id == ctx.organization_id).first()
    if sub:
        sub.plan_id = plan.id
        sub.status = "active"
    else:
        sub = Subscription(organization_id=ctx.organization_id, plan_id=plan.id, status="active")
        db.add(sub)
    db.commit()
    return {"message": "Subscription updated", "plan_code": plan.code}
