from typing import Optional
import uuid

from sqlalchemy import Float, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.core.db_types import GUID, JSONType
from app.core.mixins import UUIDTimestampMixin


class AIConversation(Base, UUIDTimestampMixin):
    __tablename__ = "ai_conversations"

    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    property_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("properties.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(240), default="ESTORA Private Concierge", nullable=False)
    locale: Mapped[str] = mapped_column(String(8), default="en", nullable=False)

    messages: Mapped[list["AIMessage"]] = relationship(
        "AIMessage", back_populates="conversation", cascade="all, delete-orphan"
    )


class AIMessage(Base, UUIDTimestampMixin):
    __tablename__ = "ai_messages"

    conversation_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("ai_conversations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role: Mapped[str] = mapped_column(String(24), nullable=False)  # user | assistant
    content: Mapped[str] = mapped_column(Text, nullable=False)
    citations: Mapped[list] = mapped_column(JSONType(), default=list, nullable=False)
    model_used: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)

    conversation: Mapped[AIConversation] = relationship("AIConversation", back_populates="messages")


class ValuationReport(Base, UUIDTimestampMixin):
    __tablename__ = "valuation_reports"

    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    city: Mapped[str] = mapped_column(String(120), nullable=False)
    area_name: Mapped[str] = mapped_column(String(160), nullable=False)
    property_type: Mapped[str] = mapped_column(String(48), nullable=False)
    area_sqm: Mapped[float] = mapped_column(Float, nullable=False)
    bedrooms: Mapped[int] = mapped_column(Integer, nullable=False)
    finishing_status: Mapped[str] = mapped_column(String(40), nullable=False)
    estimated_min_egp: Mapped[float] = mapped_column(Numeric(16, 2), nullable=False)
    estimated_mid_egp: Mapped[float] = mapped_column(Numeric(16, 2), nullable=False)
    estimated_max_egp: Mapped[float] = mapped_column(Numeric(16, 2), nullable=False)
    confidence_level: Mapped[str] = mapped_column(String(24), nullable=False)
    comparable_ids: Mapped[list] = mapped_column(JSONType(), default=list, nullable=False)
    factors: Mapped[list] = mapped_column(JSONType(), default=list, nullable=False)


class AIUsageLog(Base, UUIDTimestampMixin):
    __tablename__ = "ai_usage_logs"

    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    workflow_name: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    provider: Mapped[str] = mapped_column(String(48), nullable=False)
    model: Mapped[str] = mapped_column(String(80), nullable=False)
    prompt_version: Mapped[str] = mapped_column(String(32), default="v1", nullable=False)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    prompt_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    completion_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    estimated_cost_usd: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="success", nullable=False)
    user_feedback_score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
