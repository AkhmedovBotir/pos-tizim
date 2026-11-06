from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class MarketSettings(Base):
    """Do‘kon ochiq market (vitrina) sozlamalari."""

    __tablename__ = "market_settings"
    __table_args__ = (UniqueConstraint("tenant_id", name="uq_market_settings_tenant"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    slug: Mapped[str | None] = mapped_column(String(64), nullable=True, unique=True, index=True)
    # classic | modern | compact
    template: Mapped[str] = mapped_column(String(32), default="classic", nullable=False)
    title: Mapped[str | None] = mapped_column(String(160), nullable=True)
    tagline: Mapped[str | None] = mapped_column(String(240), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    welcome_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    auto_confirm: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    show_stock_qty: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )
