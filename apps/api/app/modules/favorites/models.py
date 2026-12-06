import uuid
from typing import Optional

from sqlalchemy import Boolean, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.core.db_types import GUID, JSONType
from app.core.mixins import UUIDTimestampMixin


class Favorite(Base, UUIDTimestampMixin):
    __tablename__ = "favorites"
    __table_args__ = (
        Index("ix_favorites_user_property", "user_id", "property_id", unique=True),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    property_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True
    )


class Comparison(Base, UUIDTimestampMixin):
    __tablename__ = "comparisons"

    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(160), default="Residence Comparison", nullable=False)
    property_ids: Mapped[list] = mapped_column(JSONType(), default=list, nullable=False)


class SavedSearch(Base, UUIDTimestampMixin):
    __tablename__ = "saved_searches"

    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    filters: Mapped[dict] = mapped_column(JSONType(), default=dict, nullable=False)
    alert_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    alert_frequency: Mapped[str] = mapped_column(String(32), default="weekly", nullable=False)
    last_notified_at: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
