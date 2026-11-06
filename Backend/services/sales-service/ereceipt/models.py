from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class EreceiptSettings(Base):
    __tablename__ = "ereceipt_settings"
    __table_args__ = (UniqueConstraint("tenant_id", name="uq_ereceipt_settings_tenant"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    auto_print: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    auto_sms: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    auto_telegram: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    sms_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    telegram_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Integratsiya kalitlari (keyinchalik haqiqiy gateway)
    sms_provider_note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    telegram_bot_token: Mapped[str | None] = mapped_column(String(255), nullable=True)
    telegram_chat_hint: Mapped[str | None] = mapped_column(String(160), nullable=True)
    # Oddiy chek dizayni (shablon o‘rniga) — Qoshida: 80 mm
    paper_width_mm: Mapped[int] = mapped_column(Integer, default=80, nullable=False)
    logo_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    logo_width_percent: Mapped[int] = mapped_column(Integer, default=40, nullable=False)
    show_logo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    show_meta: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    show_items: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    show_totals: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Matn qatorlari — bo‘sh qator = ko‘rsatilmaydi; {{store_name}} kabi placeholder
    header_lines: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    footer_lines: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )


class EreceiptTemplate(Base):
    """Do‘konning chek shabloni — Word uslubidagi bloklar (JSON)."""

    __tablename__ = "ereceipt_templates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # 58 | 80 | custom
    paper_width_mm: Mapped[int] = mapped_column(Integer, default=58, nullable=False)
    # Qator uzunligi (belgi). 0 bo‘lsa paper_width dan hisoblanadi.
    chars_per_line: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    logo_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    logo_width_percent: Mapped[int] = mapped_column(Integer, default=40, nullable=False)
    blocks: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )


class EreceiptSendLog(Base):
    __tablename__ = "ereceipt_send_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    sale_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    channel: Mapped[str] = mapped_column(String(20), nullable=False)  # sms|telegram|print
    status: Mapped[str] = mapped_column(String(20), nullable=False)  # queued|sent|failed|stub
    target: Mapped[str | None] = mapped_column(String(160), nullable=True)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
