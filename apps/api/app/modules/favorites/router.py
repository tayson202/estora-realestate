from typing import List
import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.exceptions import NotFoundError
from app.modules.auth.dependencies import CurrentUserContext, get_current_user
from app.modules.favorites.models import Comparison, Favorite, SavedSearch
from app.modules.properties.models import Property
from app.modules.properties.service import serialize_property_detail, serialize_property_summary

router = APIRouter(tags=["Buyer Engagement"])


class ComparisonCreateRequest(BaseModel):
    name: str = Field(default="Residence Comparison", min_length=2, max_length=160)
    property_ids: List[str] = Field(min_length=2, max_length=4)


class SavedSearchCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    filters: dict
    alert_enabled: bool = True
    alert_frequency: str = Field(default="weekly", pattern="^(instant|daily|weekly)$")


@router.get("/favorites")
def list_favorites(
    ctx: CurrentUserContext = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[dict]:
    favs = db.query(Favorite).filter(Favorite.user_id == ctx.user.id).all()
    if not favs:
        return []
    prop_ids = [f.property_id for f in favs]
    props = db.query(Property).filter(Property.id.in_(prop_ids), Property.deleted_at.is_(None)).all()
    return [serialize_property_summary(p, db, set(prop_ids)) for p in props]


@router.post("/favorites/{property_id}")
def toggle_favorite(
    property_id: uuid.UUID,
    ctx: CurrentUserContext = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    prop = db.query(Property).filter(Property.id == property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise NotFoundError("Property")

    existing = (
        db.query(Favorite)
        .filter(Favorite.user_id == ctx.user.id, Favorite.property_id == property_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"property_id": str(property_id), "is_favorited": False}

    db.add(Favorite(user_id=ctx.user.id, property_id=property_id))
    db.commit()
    return {"property_id": str(property_id), "is_favorited": True}


@router.get("/comparisons")
def list_comparisons(
    ctx: CurrentUserContext = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[dict]:
    comps = (
        db.query(Comparison)
        .filter(Comparison.user_id == ctx.user.id, Comparison.deleted_at.is_(None))
        .order_by(Comparison.created_at.desc())
        .all()
    )
    results = []
    for c in comps:
        ids = [uuid.UUID(pid) for pid in c.property_ids]
        props = db.query(Property).filter(Property.id.in_(ids), Property.deleted_at.is_(None)).all()
        results.append(
            {
                "id": str(c.id),
                "name": c.name,
                "properties": [serialize_property_detail(p, db) for p in props],
                "created_at": c.created_at.isoformat(),
            }
        )
    return results


@router.post("/comparisons", status_code=201)
def create_comparison(
    payload: ComparisonCreateRequest,
    ctx: CurrentUserContext = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    comp = Comparison(user_id=ctx.user.id, name=payload.name, property_ids=payload.property_ids)
    db.add(comp)
    db.commit()
    db.refresh(comp)
    return {"id": str(comp.id), "name": comp.name, "property_ids": comp.property_ids}


@router.delete("/comparisons/{comparison_id}")
def delete_comparison(
    comparison_id: uuid.UUID,
    ctx: CurrentUserContext = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    comp = (
        db.query(Comparison)
        .filter(Comparison.id == comparison_id, Comparison.user_id == ctx.user.id)
        .first()
    )
    if not comp:
        raise NotFoundError("Comparison")
    db.delete(comp)
    db.commit()
    return {"message": "Comparison deleted"}


@router.get("/saved-searches")
def list_saved_searches(
    ctx: CurrentUserContext = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[dict]:
    items = (
        db.query(SavedSearch)
        .filter(SavedSearch.user_id == ctx.user.id, SavedSearch.deleted_at.is_(None))
        .order_by(SavedSearch.created_at.desc())
        .all()
    )
    return [
        {
            "id": str(s.id),
            "name": s.name,
            "filters": s.filters,
            "alert_enabled": s.alert_enabled,
            "alert_frequency": s.alert_frequency,
            "created_at": s.created_at.isoformat(),
        }
        for s in items
    ]


@router.post("/saved-searches", status_code=201)
def create_saved_search(
    payload: SavedSearchCreateRequest,
    ctx: CurrentUserContext = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    item = SavedSearch(
        user_id=ctx.user.id,
        name=payload.name,
        filters=payload.filters,
        alert_enabled=payload.alert_enabled,
        alert_frequency=payload.alert_frequency,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {
        "id": str(item.id),
        "name": item.name,
        "filters": item.filters,
        "alert_enabled": item.alert_enabled,
        "alert_frequency": item.alert_frequency,
    }


@router.delete("/saved-searches/{search_id}")
def delete_saved_search(
    search_id: uuid.UUID,
    ctx: CurrentUserContext = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    item = (
        db.query(SavedSearch)
        .filter(SavedSearch.id == search_id, SavedSearch.user_id == ctx.user.id)
        .first()
    )
    if not item:
        raise NotFoundError("SavedSearch")
    db.delete(item)
    db.commit()
    return {"message": "Saved search removed"}
