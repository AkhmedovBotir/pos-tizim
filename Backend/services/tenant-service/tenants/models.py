from datetime import datetime, timezone

from sqlalchemy import DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Tenant(Base):
    __tablename__ = "tenants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    # Qisqa ochiq do‘kon ID (Agent bot / Sozlamalar) — 6 belgi base36
    store_code: Mapped[str | None] = mapped_column(
        String(12), unique=True, index=True, nullable=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    phone: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    modules: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )


class ModuleHotkey(Base):
    __tablename__ = "module_hotkeys"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    module_id: Mapped[str] = mapped_column(String(10), unique=True, index=True, nullable=False)
    hotkey: Mapped[str] = mapped_column(String(30), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )


DEFAULT_MODULE_HOTKEYS: dict[str, str] = {
    "01": "F1",    # Savdo va Kassa
    "02": "F2",    # Qarz daftari va Nasiya
    "03": "F3",    # Omborxona
    "04": "F4",    # Mahsulotlar katalogi
    "05": "F5",    # Smena boshqaruvi
    "06": "F6",    # Xodimlarga rollar
    "07": "F7",    # Hisobotlar va tahlil
    "08": "F8",    # Mijozlar va sodiqlik
    "15": "F9",    # Elektron chek va xabarnoma
    "20": "F10",   # Oflayn rejim va sinxronlash
    "22": "F11",   # Uskunalar integratsiyasi
    "17": "F12",   # Kafolat va qaytarishlar
    "10": "Alt+F", # Moliya va xarajatlar
    "13": "Alt+K", # Ish haqi va KPI
    "18": "Alt+M", # Kassir motivatsiyasi
    "23": "Alt+Y", # Yetkazib beruvchilar
    "26": "Alt+B", # Bron qilish
}
