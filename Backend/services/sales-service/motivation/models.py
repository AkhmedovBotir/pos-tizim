from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class MotivationSettings(Base):
    """Tenant bo‘yicha motivatsiya sozlamalari."""

    __tablename__ = "motivation_settings"
    __table_args__ = (UniqueConstraint("tenant_id", name="uq_motivation_settings_tenant"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Kunlik / oylik savdo maqsadi (so‘m)
    daily_goal: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    monthly_goal: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=0)

    # Ball: har bir savdo + har 100 000 so‘m savdo uchun
    points_per_sale: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=1)
    points_per_100k: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=10)

    # Daraja chegaralari (davr balli)
    level_bronze: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=50)
    level_silver: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=150)
    level_gold: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=400)
    level_platinum: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=1000)

    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
