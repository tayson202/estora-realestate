from typing import Optional
import uuid

from sqlalchemy import Boolean, CheckConstraint, Float, ForeignKey, Index, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.core.db_types import EmbeddingVector, GUID, JSONType
from app.core.mixins import UUIDTimestampMixin


class Property(Base, UUIDTimestampMixin):
    __tablename__ = "properties"
    __table_args__ = (
        CheckConstraint("price_egp > 0", name="ck_properties_price_positive"),
        CheckConstraint("area_sqm > 0", name="ck_properties_area_positive"),
        CheckConstraint("bedrooms >= 0", name="ck_properties_bedrooms_nonneg"),
        CheckConstraint("bathrooms >= 0", name="ck_properties_bathrooms_nonneg"),
        Index("ix_properties_filter_core", "status", "purpose", "property_type", "city"),
        Index("ix_properties_price_area", "price_egp", "area_sqm"),
        Index("ix_properties_geo_lat_lng", "latitude", "longitude"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_by_user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    assigned_agent_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    project_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("projects.id", ondelete="SET NULL"), nullable=True, index=True
    )
    developer_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("developers.id", ondelete="SET NULL"), nullable=True, index=True
    )
    location_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("locations.id", ondelete="SET NULL"), nullable=True, index=True
    )

    slug: Mapped[str] = mapped_column(String(220), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    title_ar: Mapped[str] = mapped_column(String(240), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    description_ar: Mapped[str] = mapped_column(Text, nullable=False)

    purpose: Mapped[str] = mapped_column(String(32), nullable=False, index=True)  # buy | rent | commercial
    property_type: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), default="draft", nullable=False, index=True)

    price_egp: Mapped[float] = mapped_column(Numeric(16, 2), nullable=False)
    area_sqm: Mapped[float] = mapped_column(Float, nullable=False)
    land_area_sqm: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    bedrooms: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    bathrooms: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    floor_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    building_age_years: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    finishing_status: Mapped[str] = mapped_column(String(40), default="fully_finished", nullable=False)
    is_furnished: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    delivery_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    payment_plan_type: Mapped[str] = mapped_column(String(40), default="installments", nullable=False)
    payment_plan: Mapped[Optional[dict]] = mapped_column(JSONType(), nullable=True)

    city: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    city_ar: Mapped[str] = mapped_column(String(120), nullable=False)
    area_name: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    area_name_ar: Mapped[str] = mapped_column(String(160), nullable=False)
    compound_name: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    compound_name_ar: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)

    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    nearby_landmarks: Mapped[list] = mapped_column(JSONType(), default=list, nullable=False)
    tags: Mapped[list] = mapped_column(JSONType(), default=list, nullable=False)

    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    moderation_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    views_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    embedding: Mapped[Optional[list[float]]] = mapped_column(EmbeddingVector(384), nullable=True)

    media: Mapped[list["PropertyMedia"]] = relationship(
        "PropertyMedia", back_populates="property", cascade="all, delete-orphan"
    )
    features: Mapped[list["PropertyFeature"]] = relationship(
        "PropertyFeature", back_populates="property", cascade="all, delete-orphan"
    )


class PropertyFeature(Base, UUIDTimestampMixin):
    __tablename__ = "property_features"

    property_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    name_ar: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(64), default="amenity", nullable=False)

    property: Mapped[Property] = relationship("Property", back_populates="features")


class PropertyMedia(Base, UUIDTimestampMixin):
    __tablename__ = "property_media"

    property_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True
    )
    url: Mapped[str] = mapped_column(String(512), nullable=False)
    storage_key: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    media_type: Mapped[str] = mapped_column(String(32), default="image", nullable=False)  # image | floor_plan | video
    mime_type: Mapped[str] = mapped_column(String(64), default="image/jpeg", nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    caption: Mapped[Optional[str]] = mapped_column(String(240), nullable=True)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    property: Mapped[Property] = relationship("Property", back_populates="media")
