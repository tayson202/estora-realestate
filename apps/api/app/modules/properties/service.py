import math
import re
from typing import Optional
import uuid

from sqlalchemy import asc, desc, or_, text
from sqlalchemy.orm import Session

from app.core.exceptions import EstoraError, ForbiddenError
from app.modules.agents.models import AgentProfile
from app.modules.ai.embeddings import compute_text_embedding
from app.modules.developers.models import Developer
from app.modules.favorites.models import Favorite
from app.modules.properties.models import Property, PropertyFeature, PropertyMedia
from app.modules.properties.schemas import PropertyCreateRequest, PropertyUpdateRequest
from app.modules.users.models import Organization, User


def _slugify(title: str) -> str:
    clean = re.sub(r"[^a-zA-Z0-9]+", "-", title.lower()).strip("-")
    return f"{clean[:120]}-{str(uuid.uuid4())[:6]}"


def serialize_property_summary(
    prop: Property,
    db: Session,
    favorited_ids: Optional[set[uuid.UUID]] = None,
) -> dict:
    primary = next((m for m in prop.media if m.is_primary), None) or (prop.media[0] if prop.media else None)
    dev_name = None
    if prop.developer_id:
        dev = db.query(Developer).filter(Developer.id == prop.developer_id).first()
        dev_name = dev.name if dev else None

    return {
        "id": str(prop.id),
        "slug": prop.slug,
        "title": prop.title,
        "title_ar": prop.title_ar,
        "purpose": prop.purpose,
        "property_type": prop.property_type,
        "status": prop.status,
        "price_egp": float(prop.price_egp),
        "area_sqm": float(prop.area_sqm),
        "bedrooms": prop.bedrooms,
        "bathrooms": prop.bathrooms,
        "finishing_status": prop.finishing_status,
        "payment_plan_type": prop.payment_plan_type,
        "delivery_year": prop.delivery_year,
        "city": prop.city,
        "city_ar": prop.city_ar,
        "area_name": prop.area_name,
        "area_name_ar": prop.area_name_ar,
        "compound_name": prop.compound_name,
        "compound_name_ar": prop.compound_name_ar,
        "latitude": prop.latitude,
        "longitude": prop.longitude,
        "primary_image_url": primary.url if primary else "/images/properties/hero-villa-new-cairo.jpg",
        "is_featured": prop.is_featured,
        "is_verified": prop.is_verified,
        "is_favorited": (prop.id in favorited_ids) if favorited_ids is not None else False,
        "developer_name": dev_name,
        "project_name": prop.compound_name,
        "created_at": prop.created_at.isoformat(),
    }


def serialize_property_detail(
    prop: Property,
    db: Session,
    favorited_ids: Optional[set[uuid.UUID]] = None,
) -> dict:
    summary = serialize_property_summary(prop, db, favorited_ids)
    agent_data = None
    if prop.assigned_agent_id:
        u = db.query(User).filter(User.id == prop.assigned_agent_id).first()
        ap = db.query(AgentProfile).filter(AgentProfile.user_id == prop.assigned_agent_id).first()
        if u:
            agent_data = {
                "id": str(ap.id) if ap else str(u.id),
                "user_id": str(u.id),
                "organization_id": str(ap.organization_id) if ap and ap.organization_id else None,
                "full_name": u.profile.full_name if u.profile else u.email,
                "full_name_ar": u.profile.full_name_ar if u.profile else None,
                "title": ap.title if ap else "Private Property Advisor",
                "title_ar": ap.title_ar if ap else "مستشار عقاري خاص",
                "bio": ap.bio if ap else "",
                "bio_ar": ap.bio_ar if ap else "",
                "avatar_url": u.profile.avatar_url if u.profile else None,
                "phone": u.profile.phone if u.profile else None,
                "languages": ap.languages if ap else ["English", "Arabic"],
                "specialization_areas": ap.specialization_areas if ap else [],
                "is_verified": ap.is_verified if ap else u.is_verified,
            }

    dev_data = None
    if prop.developer_id:
        dev = db.query(Developer).filter(Developer.id == prop.developer_id).first()
        if dev:
            dev_data = {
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
            }

    return {
        **summary,
        "description": prop.description,
        "description_ar": prop.description_ar,
        "floor_number": prop.floor_number,
        "land_area_sqm": prop.land_area_sqm,
        "is_furnished": prop.is_furnished,
        "payment_plan": prop.payment_plan,
        "amenities": [f.name for f in prop.features],
        "nearby_landmarks": prop.nearby_landmarks or [],
        "media": [
            {
                "id": str(m.id),
                "url": m.url,
                "media_type": m.media_type,
                "caption": m.caption,
                "is_primary": m.is_primary,
                "sort_order": m.sort_order,
            }
            for m in sorted(prop.media, key=lambda x: (not x.is_primary, x.sort_order))
        ],
        "agent": agent_data,
        "developer": dev_data,
        "project_id": str(prop.project_id) if prop.project_id else None,
        "organization_id": str(prop.organization_id),
        "views_count": prop.views_count,
    }


def search_properties(
    db: Session,
    *,
    q: Optional[str] = None,
    city: Optional[str] = None,
    area: Optional[str] = None,
    compound: Optional[str] = None,
    purpose: Optional[str] = None,
    property_type: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    min_bedrooms: Optional[int] = None,
    min_bathrooms: Optional[int] = None,
    min_area: Optional[float] = None,
    max_area: Optional[float] = None,
    finishing_status: Optional[str] = None,
    delivery_year: Optional[int] = None,
    is_furnished: Optional[bool] = None,
    developer_id: Optional[str] = None,
    payment_plan_type: Optional[str] = None,
    featured_only: bool = False,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_km: Optional[float] = None,
    sort_by: str = "featured",
    page: int = 1,
    page_size: int = 12,
    current_user_id: Optional[uuid.UUID] = None,
) -> dict:
    query = db.query(Property).filter(
        Property.deleted_at.is_(None),
        Property.status == "published",
    )

    if q:
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Property.title.ilike(term),
                Property.title_ar.ilike(term),
                Property.description.ilike(term),
                Property.city.ilike(term),
                Property.area_name.ilike(term),
                Property.compound_name.ilike(term),
            )
        )
    if city:
        query = query.filter(or_(Property.city.ilike(f"%{city}%"), Property.city_ar.ilike(f"%{city}%")))
    if area:
        query = query.filter(or_(Property.area_name.ilike(f"%{area}%"), Property.area_name_ar.ilike(f"%{area}%")))
    if compound:
        query = query.filter(
            or_(Property.compound_name.ilike(f"%{compound}%"), Property.compound_name_ar.ilike(f"%{compound}%"))
        )
    if purpose:
        query = query.filter(Property.purpose == purpose)
    if property_type:
        query = query.filter(Property.property_type == property_type)
    if min_price is not None:
        query = query.filter(Property.price_egp >= min_price)
    if max_price is not None:
        query = query.filter(Property.price_egp <= max_price)
    if min_bedrooms is not None:
        query = query.filter(Property.bedrooms >= min_bedrooms)
    if min_bathrooms is not None:
        query = query.filter(Property.bathrooms >= min_bathrooms)
    if min_area is not None:
        query = query.filter(Property.area_sqm >= min_area)
    if max_area is not None:
        query = query.filter(Property.area_sqm <= max_area)
    if finishing_status:
        query = query.filter(Property.finishing_status == finishing_status)
    if delivery_year is not None:
        query = query.filter(Property.delivery_year <= delivery_year)
    if is_furnished is not None:
        query = query.filter(Property.is_furnished == is_furnished)
    if developer_id:
        try:
            query = query.filter(Property.developer_id == uuid.UUID(developer_id))
        except ValueError:
            pass
    if payment_plan_type:
        query = query.filter(Property.payment_plan_type == payment_plan_type)
    if featured_only:
        query = query.filter(Property.is_featured.is_(True))

    # Geospatial query: PostGIS ST_DWithin on PostgreSQL, bounding box on SQLite
    if lat is not None and lng is not None and radius_km is not None and radius_km > 0:
        dialect = db.bind.dialect.name if db.bind else "sqlite"
        if dialect == "postgresql":
            query = query.filter(
                text(
                    "ST_DWithin("
                    "ST_SetSRID(ST_MakePoint(properties.longitude, properties.latitude), 4326)::geography, "
                    "ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography, "
                    ":meters)"
                ).bindparams(lat=lat, lng=lng, meters=radius_km * 1000.0)
            )
        else:
            lat_delta = radius_km / 111.0
            lng_delta = radius_km / (111.0 * max(0.2, math.cos(math.radians(lat))))
            query = query.filter(
                Property.latitude.between(lat - lat_delta, lat + lat_delta),
                Property.longitude.between(lng - lng_delta, lng + lng_delta),
            )

    if sort_by == "price_asc":
        query = query.order_by(asc(Property.price_egp))
    elif sort_by == "price_desc":
        query = query.order_by(desc(Property.price_egp))
    elif sort_by == "area_desc":
        query = query.order_by(desc(Property.area_sqm))
    elif sort_by == "newest":
        query = query.order_by(desc(Property.created_at))
    else:
        query = query.order_by(desc(Property.is_featured), desc(Property.created_at))

    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()

    fav_ids: set[uuid.UUID] = set()
    if current_user_id and items:
        fav_rows = (
            db.query(Favorite.property_id)
            .filter(
                Favorite.user_id == current_user_id,
                Favorite.property_id.in_([p.id for p in items]),
            )
            .all()
        )
        fav_ids = {r[0] for r in fav_rows}

    return {
        "items": [serialize_property_summary(p, db, fav_ids) for p in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, math.ceil(total / page_size)),
    }


def create_property(
    db: Session,
    payload: PropertyCreateRequest,
    user: User,
    organization_id: uuid.UUID,
) -> Property:
    if not organization_id:
        raise ForbiddenError("An organization context is required to create a property")

    embed_text = f"{payload.title} {payload.description} {payload.city} {payload.area_name} {payload.property_type} {' '.join(payload.tags)}"
    prop = Property(
        organization_id=organization_id,
        created_by_user_id=user.id,
        assigned_agent_id=user.id,
        project_id=uuid.UUID(payload.project_id) if payload.project_id else None,
        slug=_slugify(payload.title),
        title=payload.title,
        title_ar=payload.title_ar or payload.title,
        description=payload.description,
        description_ar=payload.description_ar or payload.description,
        purpose=payload.purpose,
        property_type=payload.property_type,
        status="draft",
        price_egp=payload.price_egp,
        area_sqm=payload.area_sqm,
        land_area_sqm=payload.land_area_sqm,
        bedrooms=payload.bedrooms,
        bathrooms=payload.bathrooms,
        floor_number=payload.floor_number,
        finishing_status=payload.finishing_status,
        is_furnished=payload.is_furnished,
        delivery_year=payload.delivery_year,
        payment_plan_type=payload.payment_plan_type,
        payment_plan=payload.payment_plan.model_dump() if payload.payment_plan else None,
        city=payload.city,
        city_ar=payload.city_ar or payload.city,
        area_name=payload.area_name,
        area_name_ar=payload.area_name_ar or payload.area_name,
        compound_name=payload.compound_name,
        compound_name_ar=payload.compound_name_ar or payload.compound_name,
        latitude=payload.latitude,
        longitude=payload.longitude,
        nearby_landmarks=[lm.model_dump() for lm in payload.nearby_landmarks],
        tags=payload.tags,
        is_verified=False,
        embedding=compute_text_embedding(embed_text),
    )
    db.add(prop)
    db.flush()

    if payload.primary_image_url:
        db.add(
            PropertyMedia(
                property_id=prop.id,
                url=payload.primary_image_url,
                media_type="image",
                is_primary=True,
                sort_order=0,
            )
        )
    for amenity in payload.amenities:
        db.add(PropertyFeature(property_id=prop.id, name=amenity, name_ar=amenity, category="amenity"))

    db.commit()
    db.refresh(prop)
    return prop


def assert_property_org_access(prop: Property, user: User, org_id: Optional[uuid.UUID]) -> None:
    if user.role == "admin":
        return
    if not org_id or prop.organization_id != org_id:
        raise ForbiddenError("You do not have permission to access or modify another organization's property")


def update_property(
    db: Session,
    prop: Property,
    payload: PropertyUpdateRequest,
) -> Property:
    data = payload.model_dump(exclude_unset=True)
    amenities = data.pop("amenities", None)
    payment_plan = data.pop("payment_plan", None)

    for k, v in data.items():
        setattr(prop, k, v)

    if payment_plan is not None:
        prop.payment_plan = payment_plan

    if amenities is not None:
        db.query(PropertyFeature).filter(PropertyFeature.property_id == prop.id).delete()
        for amenity in amenities:
            db.add(PropertyFeature(property_id=prop.id, name=amenity, name_ar=amenity))

    embed_text = f"{prop.title} {prop.description} {prop.city} {prop.area_name} {prop.property_type}"
    prop.embedding = compute_text_embedding(embed_text)

    db.commit()
    db.refresh(prop)
    return prop


def submit_property_for_approval(db: Session, prop: Property) -> Property:
    if not prop.media:
        raise EstoraError("At least one verified image is required before submission", status_code=400, code="MEDIA_REQUIRED")
    prop.status = "pending"
    db.commit()
    db.refresh(prop)
    return prop


def publish_property(db: Session, prop: Property, actor: User) -> Property:
    """Enforces rule: unverified listings cannot be published directly unless approved/verified or admin."""
    org = db.query(Organization).filter(Organization.id == prop.organization_id).first()
    if actor.role != "admin":
        if prop.status != "approved":
            raise ForbiddenError("Unverified or unapproved listings cannot be published until approved by moderation")
        if not org or not org.is_verified:
            raise ForbiddenError("Organization must be verified before publishing listings")
    prop.is_verified = True
    prop.status = "published"
    db.commit()
    db.refresh(prop)
    return prop
