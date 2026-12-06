from datetime import datetime
from typing import Optional
import uuid

from sqlalchemy import DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.core.db_types import GUID
from app.core.mixins import UUIDTimestampMixin


class Inquiry(Base, UUIDTimestampMixin):
    __tablename__ = "inquiries"

    property_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True
    )
    organization_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    buyer_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str] = mapped_column(String(32), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    preferred_contact_method: Mapped[str] = mapped_column(String(32), default="phone", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="open", nullable=False)


class Lead(Base, UUIDTimestampMixin):
    __tablename__ = "leads"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    property_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("properties.id", ondelete="SET NULL"), nullable=True, index=True
    )
    inquiry_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("inquiries.id", ondelete="SET NULL"), nullable=True
    )
    assigned_to_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    client_name: Mapped[str] = mapped_column(String(160), nullable=False)
    client_email: Mapped[str] = mapped_column(String(255), nullable=False)
    client_phone: Mapped[str] = mapped_column(String(32), nullable=False)
    stage: Mapped[str] = mapped_column(String(40), default="new", nullable=False, index=True)
    source: Mapped[str] = mapped_column(String(40), default="property_inquiry", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    activities: Mapped[list["LeadActivity"]] = relationship(
        "LeadActivity", back_populates="lead", cascade="all, delete-orphan"
    )


class LeadActivity(Base, UUIDTimestampMixin):
    __tablename__ = "lead_activities"

    lead_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, index=True
    )
    actor_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    activity_type: Mapped[str] = mapped_column(String(48), nullable=False)  # note | call | status_change | viewing
    summary: Mapped[str] = mapped_column(Text, nullable=False)

    lead: Mapped[Lead] = relationship("Lead", back_populates="activities")


class Appointment(Base, UUIDTimestampMixin):
    __tablename__ = "appointments"
    __table_args__ = (
        Index("ix_appointments_agent_slot", "assigned_agent_id", "scheduled_at", "status"),
    )

    property_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True
    )
    organization_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    buyer_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    assigned_agent_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    client_name: Mapped[str] = mapped_column(String(160), nullable=False)
    client_email: Mapped[str] = mapped_column(String(255), nullable=False)
    client_phone: Mapped[str] = mapped_column(String(32), nullable=False)
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    duration_minutes: Mapped[int] = mapped_column(default=45, nullable=False)
    viewing_type: Mapped[str] = mapped_column(String(32), default="in_person", nullable=False)  # in_person | video
    status: Mapped[str] = mapped_column(String(32), default="confirmed", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
