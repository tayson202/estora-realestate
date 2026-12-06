from typing import Optional
import uuid

from sqlalchemy import Boolean, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.core.db_types import GUID, JSONType
from app.core.mixins import UUIDTimestampMixin


class SubscriptionPlan(Base, UUIDTimestampMixin):
    __tablename__ = "subscription_plans"

    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    name_ar: Mapped[str] = mapped_column(String(120), nullable=False)
    target_role: Mapped[str] = mapped_column(String(32), nullable=False)  # agent | agency | developer
    monthly_price_egp: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    max_active_listings: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    ai_credits_monthly: Mapped[int] = mapped_column(Integer, default=500, nullable=False)
    features: Mapped[list] = mapped_column(JSONType(), default=list, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Subscription(Base, UUIDTimestampMixin):
    __tablename__ = "subscriptions"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    plan_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("subscription_plans.id", ondelete="RESTRICT"), nullable=False
    )
    status: Mapped[str] = mapped_column(String(32), default="active", nullable=False)
    current_period_end: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    ai_credits_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
