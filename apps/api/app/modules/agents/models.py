from typing import Optional
import uuid

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.core.db_types import GUID, JSONType
from app.core.mixins import UUIDTimestampMixin


class AgentProfile(Base, UUIDTimestampMixin):
    __tablename__ = "agent_profiles"

    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    organization_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(120), default="Private Property Advisor", nullable=False)
    title_ar: Mapped[str] = mapped_column(String(120), default="مستشار عقاري خاص", nullable=False)
    bio: Mapped[str] = mapped_column(Text, default="", nullable=False)
    bio_ar: Mapped[str] = mapped_column(Text, default="", nullable=False)
    languages: Mapped[list] = mapped_column(JSONType(), default=lambda: ["English", "Arabic"], nullable=False)
    specialization_areas: Mapped[list] = mapped_column(JSONType(), default=list, nullable=False)
    license_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    years_experience: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
