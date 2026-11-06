from datetime import datetime

from pydantic import BaseModel, Field


class DeviceSettingsOut(BaseModel):
    tenant_id: int
    printer_name: str
    printer_connection: str
    paper_width_mm: int
    auto_print: bool
    scanner_enabled: bool
    scanner_name: str
    scanner_suffix: str
    scanner_max_interval_ms: int
    scale_enabled: bool
    cash_drawer_enabled: bool
    customer_display_enabled: bool
    last_sync_at: datetime | None = None
    last_sync_note: str | None = None
    updated_at: datetime | None = None

    model_config = {"from_attributes": True}


class DeviceSettingsUpdate(BaseModel):
    printer_name: str | None = Field(default=None, max_length=160)
    printer_connection: str | None = Field(default=None, max_length=40)
    paper_width_mm: int | None = Field(default=None, ge=40, le=120)
    auto_print: bool | None = None
    scanner_enabled: bool | None = None
    scanner_name: str | None = Field(default=None, max_length=160)
    scanner_suffix: str | None = Field(default=None, max_length=10)
    scanner_max_interval_ms: int | None = Field(default=None, ge=20, le=200)
    scale_enabled: bool | None = None
    cash_drawer_enabled: bool | None = None
    customer_display_enabled: bool | None = None


class DeviceSyncIn(BaseModel):
    printer_found: bool = False
    scanner_ready: bool = False
    printer_name: str | None = None
    note: str | None = Field(default=None, max_length=255)


class DeviceSyncOut(BaseModel):
    ok: bool
    settings: DeviceSettingsOut
    detail: str
