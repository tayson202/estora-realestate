import uuid
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.exceptions import NotFoundError
from app.modules.agents.models import AgentProfile
from app.modules.properties.models import Property
from app.modules.properties.service import serialize_property_summary
from app.modules.users.models import User

router = APIRouter(prefix="/agents", tags=["Agents"])


@router.get("")
def list_agents(db: Session = Depends(get_db)) -> list[dict]:
    profiles = db.query(AgentProfile).filter(AgentProfile.deleted_at.is_(None)).all()
    counts = dict(
        db.query(Property.assigned_agent_id, func.count(Property.id))
        .filter(Property.status == "published", Property.deleted_at.is_(None))
        .group_by(Property.assigned_agent_id)
        .all()
    )
    results = []
    for ap in profiles:
        u = db.query(User).filter(User.id == ap.user_id).first()
        if not u:
            continue
        results.append(
            {
                "id": str(ap.id),
                "user_id": str(u.id),
                "organization_id": str(ap.organization_id) if ap.organization_id else None,
                "full_name": u.profile.full_name if u.profile else u.email,
                "full_name_ar": u.profile.full_name_ar if u.profile else None,
                "title": ap.title,
                "title_ar": ap.title_ar,
                "bio": ap.bio,
                "bio_ar": ap.bio_ar,
                "avatar_url": u.profile.avatar_url if u.profile else None,
                "phone": u.profile.phone if u.profile else None,
                "languages": ap.languages,
                "specialization_areas": ap.specialization_areas,
                "years_experience": ap.years_experience,
                "is_verified": ap.is_verified,
                "active_listings_count": int(counts.get(u.id, 0)),
            }
        )
    return results


@router.get("/{agent_id}")
def get_agent_profile(agent_id: str, db: Session = Depends(get_db)) -> dict:
    try:
        uid = uuid.UUID(agent_id)
    except ValueError:
        raise NotFoundError("Agent")

    ap = db.query(AgentProfile).filter((AgentProfile.id == uid) | (AgentProfile.user_id == uid)).first()
    if not ap:
        raise NotFoundError("Agent")
    u = db.query(User).filter(User.id == ap.user_id).first()
    if not u:
        raise NotFoundError("Agent")

    listings = (
        db.query(Property)
        .filter(
            Property.assigned_agent_id == u.id,
            Property.status == "published",
            Property.deleted_at.is_(None),
        )
        .all()
    )
    return {
        "id": str(ap.id),
        "user_id": str(u.id),
        "organization_id": str(ap.organization_id) if ap.organization_id else None,
        "full_name": u.profile.full_name if u.profile else u.email,
        "full_name_ar": u.profile.full_name_ar if u.profile else None,
        "title": ap.title,
        "title_ar": ap.title_ar,
        "bio": ap.bio,
        "bio_ar": ap.bio_ar,
        "avatar_url": u.profile.avatar_url if u.profile else None,
        "phone": u.profile.phone if u.profile else None,
        "languages": ap.languages,
        "specialization_areas": ap.specialization_areas,
        "years_experience": ap.years_experience,
        "is_verified": ap.is_verified,
        "listings": [serialize_property_summary(p, db) for p in listings],
    }
