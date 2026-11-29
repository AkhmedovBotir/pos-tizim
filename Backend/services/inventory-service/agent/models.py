"""Platform Agent bot sozlamalari + kirim draftlari."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class PlatformAgentSettings(Base):
    """Bitta qator — platform Agent bot + OvozAI."""

    __tablename__ = "platform_agent_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    agent_bot_token: Mapped[str | None] = mapped_column(String(255), nullable=True)
    agent_bot_username: Mapped[str | None] = mapped_column(String(120), nullable=True)
    agent_bot_active: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    ovozai_api_key: Mapped[str | None] = mapped_column(String(255), nullable=True)
    ovozai_webhook_secret: Mapped[str | None] = mapped_column(String(255), nullable=True)
    polling_offset: Mapped[int | None] = mapped_column(Integer, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )


class AgentStockDraft(Base):
    __tablename__ = "agent_stock_drafts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    branch_id: Mapped[int] = mapped_column(Integer, default=0, nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False, index=True)
    input_mode: Mapped[str] = mapped_column(String(20), default="text", nullable=False)
    telegram_user_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    telegram_chat_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    telegram_username: Mapped[str | None] = mapped_column(String(120), nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    raw_transcript: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reviewed_by_actor: Mapped[str | None] = mapped_column(String(20), nullable=True)
    reviewed_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reviewed_by_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    receipt_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    lines: Mapped[list["AgentStockDraftLine"]] = relationship(
        "AgentStockDraftLine",
        back_populates="draft",
        cascade="all, delete-orphan",
        order_by="AgentStockDraftLine.sort_order",
    )


class AgentStockDraftLine(Base):
    __tablename__ = "agent_stock_draft_lines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    draft_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("agent_stock_drafts.id", ondelete="CASCADE"), index=True
    )
    product_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    product_barcode: Mapped[str | None] = mapped_column(String(64), nullable=True)
    qty: Mapped[Decimal] = mapped_column(Numeric(14, 3), default=Decimal("0"), nullable=False)
    buy_price: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    sell_price: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    draft: Mapped["AgentStockDraft"] = relationship("AgentStockDraft", back_populates="lines")
