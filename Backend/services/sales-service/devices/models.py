from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class DeviceSettings(Base):
    """Do‘kon uskunalari sozlamasi (printer + skaner; qolganlari tez kunda)."""

    __tablename__ = "device_settings"
    __table_args__ = (UniqueConstraint("tenant_id", name="uq_device_settings_tenant"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)

    # Printer
    printer_name: Mapped[str] = mapped_column(String(160), nullable=False, default="Xprinter XP-365B")
    printer_connection: Mapped[str] = mapped_column(String(40), nullable=False, default="usb")
    paper_width_mm: Mapped[int] = mapped_column(Integer, nullable=False, default=58)
    auto_print: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    # Scanner (USB HID / klaviatura emulyatsiya)
    scanner_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    scanner_name: Mapped[str] = mapped_column(String(160), nullable=False, default="USB skaner")
    scanner_suffix: Mapped[str] = mapped_column(String(10), nullable=False, default="Enter")
    # Tez ketma-ket belgi oralig‘i (ms) — skaner vs qo‘lda yozish
    scanner_max_interval_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=50)

    # Kelajak (tez kunda) — faqat bayroqlar
    scale_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    cash_drawer_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    customer_display_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    last_sync_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_sync_note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )
