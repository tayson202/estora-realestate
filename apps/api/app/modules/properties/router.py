from typing import Optional
import uuid

from fastapi import APIRouter, Depends, File, Query, UploadFile
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.exceptions import NotFoundError
from app.modules.auth.dependencies import (
    CurrentUserContext,
    get_optional_user,
    require_roles,
)
from app.modules.favorites.models import Favorite
from app.modules.properties.models import Property, PropertyMedia
from app.modules.properties.schemas import (
    PropertyCreateRequest,
    PropertyMediaAttachRequest,
    PropertyUpdateRequest,
)
from app.modules.properties.service import (
    assert_property_org_access,
    create_property,
    publish_property,
    search_properties,
    serialize_property_detail,
    serialize_property_summary,
    submit_property_for_approval,
    update_property,
)
from app.modules.properties.storage import save_validated_media

router = APIRouter(prefix="/properties", tags=["Properties"])


@router.get("")
def list_properties(
    q: Optional[str] = None,
    city: Optional[str] = None,
    area: Optional[str] = None,
    compound: Optional[str] = None,
    purpose: Optional[str] = None,
    property_type: Optional[str] = None,
    min_price: Optional[float] = Query(default=None, ge=0),
    max_price: Optional[float] = Query(default=None, ge=0),
    min_bedrooms: Optional[int] = Query(default=None, ge=0),
    min_bathrooms: Optional[int] = Query(default=None, ge=0),
    min_area: Optional[float] = Query(default=None, ge=0),
    max_area: Optional[float] = Query(default=None, ge=0),
    finishing_status: Optional[str] = None,
    delivery_year: Optional[int] = None,
    is_furnished: Optional[bool] = None,
    developer_id: Optional[str] = None,
    payment_plan_type: Optional[str] = None,
    featured_only: bool = False,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_km: Optional[float] = Query(default=None, gt=0, le=200),
    sort_by: str = "featured",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    ctx: Optional[CurrentUserContext] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    return search_properties(
        db,
        q=q,
        city=city,
        area=area,
        compound=compound,
        purpose=purpose,
        property_type=property_type,
        min_price=min_price,
        max_price=max_price,
        min_bedrooms=min_bedrooms,
        min_bathrooms=min_bathrooms,
        min_area=min_area,
        max_area=max_area,
        finishing_status=finishing_status,
        delivery_year=delivery_year,
        is_furnished=is_furnished,
        developer_id=developer_id,
        payment_plan_type=payment_plan_type,
        featured_only=featured_only,
        lat=lat,
        lng=lng,
        radius_km=radius_km,
        sort_by=sort_by,
        page=page,
        page_size=page_size,
        current_user_id=ctx.user.id if ctx else None,
    )


@router.get("/mine")
def list_my_org_properties(
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> list[dict]:
    query = db.query(Property).filter(Property.deleted_at.is_(None))
    if ctx.user.role != "admin":
        query = query.filter(Property.organization_id == ctx.organization_id)
    props = query.order_by(Property.created_at.desc()).all()
    return [serialize_property_summary(p, db) for p in props]


@router.get("/{id_or_slug}")
def get_property_detail(
    id_or_slug: str,
    ctx: Optional[CurrentUserContext] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    prop = None
    try:
        uid = uuid.UUID(id_or_slug)
        prop = db.query(Property).filter(Property.id == uid, Property.deleted_at.is_(None)).first()
    except ValueError:
        prop = db.query(Property).filter(Property.slug == id_or_slug, Property.deleted_at.is_(None)).first()

    if not prop:
        raise NotFoundError("Property")

    # Enforce privacy on non-published properties
    if prop.status != "published":
        if not ctx or (ctx.user.role != "admin" and prop.organization_id != ctx.organization_id):
            raise NotFoundError("Property")

    # Atomic increment to prevent lost-update race conditions under concurrent reads
    from sqlalchemy import update

    db.execute(
        update(Property)
        .where(Property.id == prop.id)
        .values(views_count=Property.views_count + 1)
    )
    db.commit()
    db.refresh(prop)

    fav_ids: set[uuid.UUID] = set()
    if ctx:
        fav = (
            db.query(Favorite)
            .filter(Favorite.user_id == ctx.user.id, Favorite.property_id == prop.id)
            .first()
        )
        if fav:
            fav_ids.add(prop.id)

    similar = (
        db.query(Property)
        .filter(
            Property.id != prop.id,
            Property.status == "published",
            Property.deleted_at.is_(None),
            Property.city == prop.city,
        )
        .limit(3)
        .all()
    )
    detail = serialize_property_detail(prop, db, fav_ids)
    detail["similar_properties"] = [serialize_property_summary(s, db, fav_ids) for s in similar]
    return detail


@router.post("", status_code=201)
def create_property_endpoint(
    payload: PropertyCreateRequest,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    prop = create_property(db, payload, ctx.user, ctx.organization_id)
    return serialize_property_detail(prop, db)


@router.patch("/{property_id}")
def update_property_endpoint(
    property_id: uuid.UUID,
    payload: PropertyUpdateRequest,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    prop = db.query(Property).filter(Property.id == property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise NotFoundError("Property")
    assert_property_org_access(prop, ctx.user, ctx.organization_id)
    updated = update_property(db, prop, payload)
    return serialize_property_detail(updated, db)


@router.delete("/{property_id}")
def delete_property_endpoint(
    property_id: uuid.UUID,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    from datetime import datetime, timezone

    prop = db.query(Property).filter(Property.id == property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise NotFoundError("Property")
    assert_property_org_access(prop, ctx.user, ctx.organization_id)
    prop.deleted_at = datetime.now(timezone.utc)
    prop.status = "archived"
    db.commit()
    return {"message": "Property archived"}


@router.post("/{property_id}/submit")
def submit_property_endpoint(
    property_id: uuid.UUID,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    prop = db.query(Property).filter(Property.id == property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise NotFoundError("Property")
    assert_property_org_access(prop, ctx.user, ctx.organization_id)
    submitted = submit_property_for_approval(db, prop)
    return serialize_property_detail(submitted, db)


@router.post("/{property_id}/publish")
def publish_property_endpoint(
    property_id: uuid.UUID,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    prop = db.query(Property).filter(Property.id == property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise NotFoundError("Property")
    assert_property_org_access(prop, ctx.user, ctx.organization_id)
    published = publish_property(db, prop, ctx.user)
    return serialize_property_detail(published, db)


@router.post("/{property_id}/media/upload", status_code=201)
async def upload_property_media_endpoint(
    property_id: uuid.UUID,
    file: UploadFile = File(...),
    is_primary: bool = False,
    caption: Optional[str] = None,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    prop = db.query(Property).filter(Property.id == property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise NotFoundError("Property")
    assert_property_org_access(prop, ctx.user, ctx.organization_id)

    stored = await save_validated_media(file)
    if is_primary:
        db.query(PropertyMedia).filter(PropertyMedia.property_id == prop.id).update({"is_primary": False})

    media = PropertyMedia(
        property_id=prop.id,
        url=stored["url"],
        storage_key=stored["storage_key"],
        media_type="image",
        mime_type=stored["mime_type"],
        file_size_bytes=stored["file_size_bytes"],
        caption=caption,
        is_primary=is_primary or len(prop.media) == 0,
        sort_order=len(prop.media),
    )
    db.add(media)
    db.commit()
    db.refresh(media)
    return {
        "id": str(media.id),
        "url": media.url,
        "is_primary": media.is_primary,
        "mime_type": media.mime_type,
        "file_size_bytes": media.file_size_bytes,
    }


@router.post("/{property_id}/media", status_code=201)
def attach_property_media_endpoint(
    property_id: uuid.UUID,
    payload: PropertyMediaAttachRequest,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    prop = db.query(Property).filter(Property.id == property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise NotFoundError("Property")
    assert_property_org_access(prop, ctx.user, ctx.organization_id)
    from app.core.ssrf import validate_safe_external_url

    validate_safe_external_url(payload.url, allow_relative=True)
    if payload.is_primary:
        db.query(PropertyMedia).filter(PropertyMedia.property_id == prop.id).update({"is_primary": False})

    media = PropertyMedia(
        property_id=prop.id,
        url=payload.url,
        media_type=payload.media_type,
        caption=payload.caption,
        is_primary=payload.is_primary or len(prop.media) == 0,
        sort_order=len(prop.media),
    )
    db.add(media)
    db.commit()
    db.refresh(media)
    return {"id": str(media.id), "url": media.url, "is_primary": media.is_primary}
