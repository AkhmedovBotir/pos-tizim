from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class LoyaltySettings(Base):
    """Do‘kon sodiqlik sozlamalari (tenant bo‘yicha 1 qator)."""

    __tablename__ = "loyalty_settings"
    __table_args__ = (UniqueConstraint("tenant_id", name="uq_loyalty_settings_tenant"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Har earn_amount so‘m uchun earn_points ball
    earn_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), default=Decimal("10000"), nullable=False
    )
    earn_points: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), default=Decimal("1"), nullable=False
    )
    # 1 ball = redeem_point_value so‘m chegirma
    redeem_point_value: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), default=Decimal("100"), nullable=False
    )
    min_redeem_points: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), default=Decimal("1"), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )


class LoyaltyLedger(Base):
    """Ball tarixi: earn | redeem | adjust | reverse."""

    __tablename__ = "loyalty_ledger"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    customer_id: Mapped[int] = mapped_column(
        ForeignKey("customers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    entry_type: Mapped[str] = mapped_column(String(20), nullable=False)
    points: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    balance_after: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    sale_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_actor: Mapped[str] = mapped_column(String(20), nullable=False)
    created_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_by_name: Mapped[str] = mapped_column(String(160), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
