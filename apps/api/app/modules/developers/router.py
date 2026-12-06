import uuid
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.exceptions import ForbiddenError, NotFoundError
from app.modules.auth.dependencies import CurrentUserContext, require_roles
from app.modules.developers.models import Developer
from app.modules.projects.models import Project

router = APIRouter(prefix="/developers", tags=["Developers"])


class DeveloperProfileUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    name_ar: str = Field(min_length=2, max_length=200)
    description: str = Field(min_length=10, max_length=4000)
    description_ar: str = Field(min_length=10, max_length=4000)
    founded_year: int | None = Field(default=None, ge=1900, le=2030)
    website_url: str | None = Field(default=None, max_length=512)


@router.get("")
def list_developers(db: Session = Depends(get_db)) -> list[dict]:
    devs = db.query(Developer).filter(Developer.deleted_at.is_(None)).all()
    counts = dict(
        db.query(Project.developer_id, func.count(Project.id))
        .filter(Project.deleted_at.is_(None))
        .group_by(Project.developer_id)
        .all()
    )
    return [
        {
            "id": str(d.id),
            "organization_id": str(d.organization_id),
            "name": d.name,
            "name_ar": d.name_ar,
            "slug": d.slug,
            "description": d.description,
            "description_ar": d.description_ar,
            "logo_url": d.logo_url,
            "cover_image_url": d.cover_image_url,
            "is_verified": d.is_verified,
            "founded_year": d.founded_year,
            "website_url": d.website_url,
            "active_projects_count": int(counts.get(d.id, 0)),
        }
        for d in devs
    ]


@router.get("/{id_or_slug}")
def get_developer(id_or_slug: str, db: Session = Depends(get_db)) -> dict:
    dev = None
    try:
        dev = db.query(Developer).filter(Developer.id == uuid.UUID(id_or_slug)).first()
    except ValueError:
        dev = db.query(Developer).filter(Developer.slug == id_or_slug).first()
    if not dev:
        raise NotFoundError("Developer")

    projects = db.query(Project).filter(Project.developer_id == dev.id, Project.deleted_at.is_(None)).all()
    return {
        "id": str(dev.id),
        "organization_id": str(dev.organization_id),
        "name": dev.name,
        "name_ar": dev.name_ar,
        "slug": dev.slug,
        "description": dev.description,
        "description_ar": dev.description_ar,
        "logo_url": dev.logo_url,
        "cover_image_url": dev.cover_image_url,
        "is_verified": dev.is_verified,
        "founded_year": dev.founded_year,
        "website_url": dev.website_url,
        "projects": [
            {
                "id": str(p.id),
                "slug": p.slug,
                "name": p.name,
                "name_ar": p.name_ar,
                "city": p.city,
                "city_ar": p.city_ar,
                "starting_price_egp": float(p.starting_price_egp),
                "delivery_year": p.delivery_year,
                "hero_image_url": p.hero_image_url,
            }
            for p in projects
        ],
    }


@router.put("/me")
def upsert_my_developer_profile(
    payload: DeveloperProfileUpdate,
    ctx: CurrentUserContext = Depends(require_roles("developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    if not ctx.organization_id:
        raise ForbiddenError("Developer organization context required")
    dev = db.query(Developer).filter(Developer.organization_id == ctx.organization_id).first()
    if not dev:
        raise NotFoundError("Developer")
    dev.name = payload.name
    dev.name_ar = payload.name_ar
    dev.description = payload.description
    dev.description_ar = payload.description_ar
    dev.founded_year = payload.founded_year
    if payload.website_url:
        from app.core.ssrf import validate_safe_external_url

        validate_safe_external_url(payload.website_url, allow_relative=False)
    dev.website_url = payload.website_url
    db.commit()
    db.refresh(dev)
    return {"id": str(dev.id), "name": dev.name, "is_verified": dev.is_verified}
