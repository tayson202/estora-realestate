from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.modules.locations.models import LocationZone
from app.modules.properties.models import Property

router = APIRouter(prefix="/locations", tags=["Locations"])


@router.get("")
def list_locations(db: Session = Depends(get_db)) -> list[dict]:
    zones = db.query(LocationZone).filter(LocationZone.deleted_at.is_(None)).all()
    counts = dict(
        db.query(Property.city, func.count(Property.id))
        .filter(Property.status == "published", Property.deleted_at.is_(None))
        .group_by(Property.city)
        .all()
    )
    return [
        {
            "id": str(z.id),
            "governorate": z.governorate,
            "governorate_ar": z.governorate_ar,
            "city": z.city,
            "city_ar": z.city_ar,
            "area_name": z.area_name,
            "area_name_ar": z.area_name_ar,
            "slug": z.slug,
            "latitude": z.latitude,
            "longitude": z.longitude,
            "description": z.description,
            "description_ar": z.description_ar,
            "hero_image_url": z.hero_image_url,
            "property_count": int(counts.get(z.city, 0)),
        }
        for z in zones
    ]
