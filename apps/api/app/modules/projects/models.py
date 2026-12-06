from typing import Optional
import uuid

from sqlalchemy import Boolean, Float, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.core.db_types import GUID, JSONType
from app.core.mixins import UUIDTimestampMixin


class Project(Base, UUIDTimestampMixin):
    __tablename__ = "projects"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    developer_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("developers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    location_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("locations.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    name_ar: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False, index=True)
    city: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    city_ar: Mapped[str] = mapped_column(String(120), nullable=False)
    area_name: Mapped[str] = mapped_column(String(160), nullable=False)
    area_name_ar: Mapped[str] = mapped_column(String(160), nullable=False)
    starting_price_egp: Mapped[float] = mapped_column(Numeric(16, 2), nullable=False)
    delivery_year: Mapped[int] = mapped_column(Integer, nullable=False)
    installment_years: Mapped[int] = mapped_column(Integer, default=7, nullable=False)
    down_payment_percent: Mapped[float] = mapped_column(Float, default=10.0, nullable=False)
    hero_image_url: Mapped[str] = mapped_column(String(512), nullable=False)
    gallery_urls: Mapped[list] = mapped_column(JSONType(), default=list, nullable=False)
    masterplan_summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    masterplan_summary_ar: Mapped[str] = mapped_column(Text, nullable=False, default="")
    latitude: Mapped[float] = mapped_column(Float, default=30.0444, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, default=31.2357, nullable=False)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="published", nullable=False)

    compounds: Mapped[list["Compound"]] = relationship(
        "Compound", back_populates="project", cascade="all, delete-orphan"
    )
    units: Mapped[list["ProjectUnit"]] = relationship(
        "ProjectUnit", back_populates="project", cascade="all, delete-orphan"
    )


class Compound(Base, UUIDTimestampMixin):
    __tablename__ = "compounds"

    project_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    name_ar: Mapped[str] = mapped_column(String(200), nullable=False)
    phase_label: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    amenities: Mapped[list] = mapped_column(JSONType(), default=list, nullable=False)

    project: Mapped[Project] = relationship("Project", back_populates="compounds")
    buildings: Mapped[list["Building"]] = relationship(
        "Building", back_populates="compound", cascade="all, delete-orphan"
    )


class Building(Base, UUIDTimestampMixin):
    __tablename__ = "buildings"

    compound_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("compounds.id", ondelete="CASCADE"), nullable=False, index=True
    )
    code: Mapped[str] = mapped_column(String(64), nullable=False)
    floors_count: Mapped[int] = mapped_column(Integer, default=4, nullable=False)
    delivery_quarter: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)

    compound: Mapped[Compound] = relationship("Compound", back_populates="buildings")


class ProjectUnit(Base, UUIDTimestampMixin):
    __tablename__ = "project_units"

    project_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    compound_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("compounds.id", ondelete="SET NULL"), nullable=True
    )
    building_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("buildings.id", ondelete="SET NULL"), nullable=True
    )
    assigned_agent_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    unit_code: Mapped[str] = mapped_column(String(64), nullable=False)
    unit_type: Mapped[str] = mapped_column(String(64), nullable=False)
    floor_number: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    area_sqm: Mapped[float] = mapped_column(Float, nullable=False)
    bedrooms: Mapped[int] = mapped_column(Integer, nullable=False)
    bathrooms: Mapped[int] = mapped_column(Integer, nullable=False)
    price_egp: Mapped[float] = mapped_column(Numeric(16, 2), nullable=False)
    finishing_status: Mapped[str] = mapped_column(String(40), default="semi_finished", nullable=False)
    availability_status: Mapped[str] = mapped_column(String(32), default="available", nullable=False)  # available | reserved | sold
    payment_plan: Mapped[dict] = mapped_column(JSONType(), default=dict, nullable=False)

    project: Mapped[Project] = relationship("Project", back_populates="units")
