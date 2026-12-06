from typing import Optional
from sqlalchemy import Float, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.core.mixins import UUIDTimestampMixin


class LocationZone(Base, UUIDTimestampMixin):
    __tablename__ = "locations"
    __table_args__ = (
        Index("ix_locations_city_area", "city", "area_name"),
        Index("ix_locations_geo", "latitude", "longitude"),
    )

    governorate: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    governorate_ar: Mapped[str] = mapped_column(String(120), nullable=False)
    city: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    city_ar: Mapped[str] = mapped_column(String(120), nullable=False)
    area_name: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    area_name_ar: Mapped[str] = mapped_column(String(160), nullable=False)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False, index=True)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    description_ar: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    hero_image_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
