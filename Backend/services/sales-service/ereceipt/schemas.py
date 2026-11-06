from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class EreceiptSettingsOut(BaseModel):
    tenant_id: int
    auto_print: bool
    auto_sms: bool
    auto_telegram: bool
    sms_enabled: bool
    telegram_enabled: bool
    sms_provider_note: str | None = None
    telegram_bot_token: str | None = None
    telegram_chat_hint: str | None = None
    # Oddiy chek dizayni
    paper_width_mm: int = 58
    logo_url: str | None = None
    logo_width_percent: int = 40
    show_logo: bool = True
    show_meta: bool = True
    show_items: bool = True
    show_totals: bool = True
    header_lines: list[str] = Field(default_factory=list)
    footer_lines: list[str] = Field(default_factory=list)
    updated_at: datetime | None = None

    model_config = {"from_attributes": True}


class EreceiptSettingsUpdate(BaseModel):
    auto_print: bool | None = None
    auto_sms: bool | None = None
    auto_telegram: bool | None = None
    sms_enabled: bool | None = None
    telegram_enabled: bool | None = None
    sms_provider_note: str | None = Field(default=None, max_length=255)
    telegram_bot_token: str | None = Field(default=None, max_length=255)
    telegram_chat_hint: str | None = Field(default=None, max_length=160)
    paper_width_mm: int | None = Field(default=None, ge=40, le=120)
    logo_width_percent: int | None = Field(default=None, ge=10, le=100)
    show_logo: bool | None = None
    show_meta: bool | None = None
    show_items: bool | None = None
    show_totals: bool | None = None
    header_lines: list[str] | None = None
    footer_lines: list[str] | None = None


class ReceiptBlock(BaseModel):
    id: str
    type: Literal["logo", "text", "divider", "meta", "items", "totals"]
    content: str | None = None
    align: Literal["left", "center", "right"] | None = "left"
    bold: bool | None = False
    size: Literal["sm", "md", "lg"] | None = "md"
    style: Literal["dash", "equals", "double", "space"] | None = "dash"
    fields: list[str] | None = None


class TemplateOut(BaseModel):
    id: int
    tenant_id: int
    name: str
    is_default: bool
    paper_width_mm: int
    chars_per_line: int
    effective_chars: int
    logo_url: str | None = None
    logo_width_percent: int
    blocks: list[dict[str, Any]]
    created_at: datetime
    updated_at: datetime


class TemplateCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    paper_width_mm: int = Field(default=58, ge=40, le=120)
    chars_per_line: int = Field(default=0, ge=0, le=80)
    logo_width_percent: int = Field(default=40, ge=10, le=100)
    blocks: list[dict[str, Any]] = Field(default_factory=list)
    is_default: bool = False
    from_preset: str | None = None


class TemplateUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    paper_width_mm: int | None = Field(default=None, ge=40, le=120)
    chars_per_line: int | None = Field(default=None, ge=0, le=80)
    logo_width_percent: int | None = Field(default=None, ge=10, le=100)
    blocks: list[dict[str, Any]] | None = None
    is_default: bool | None = None


class PresetOut(BaseModel):
    key: str
    name: str
    description: str
    paper_width_mm: int
    chars_per_line: int
    logo_width_percent: int
    blocks: list[dict[str, Any]]


class PlaceholderOut(BaseModel):
    key: str
    label: str


class PreviewRequest(BaseModel):
    template_id: int | None = None
    paper_width_mm: int | None = Field(default=None, ge=40, le=120)
    chars_per_line: int | None = Field(default=None, ge=0, le=80)
    logo_width_percent: int | None = Field(default=None, ge=10, le=100)
    logo_url: str | None = None
    blocks: list[dict[str, Any]] | None = None
    sale_id: int | None = None
    # Oddiy sozlama (saqlamasdan preview)
    show_logo: bool | None = None
    show_meta: bool | None = None
    show_items: bool | None = None
    show_totals: bool | None = None
    header_lines: list[str] | None = None
    footer_lines: list[str] | None = None


class PreviewLine(BaseModel):
    text: str
    align: str = "left"
    bold: bool = False
    size: str = "md"
    kind: str = "text"  # text|divider|logo|spacer
    logo_url: str | None = None
    logo_width_percent: int | None = None


class TicketItemOut(BaseModel):
    name: str
    qty: str
    price: str
    total: str


class TicketOut(BaseModel):
    """Qoshida uslubidagi strukturali chek (preview + chop)."""

    check_label: str
    datetime: str
    shop_name: str
    seller_name: str
    customer_line: str | None = None
    logo_url: str | None = None
    logo_path: str | None = None
    logo_width_percent: int = 40
    header_extra: list[str] = Field(default_factory=list)
    items: list[TicketItemOut] = Field(default_factory=list)
    total: str = ""
    payment_method: str = "cash"
    payment_label: str = "Naqd pul"
    cash_amount: str | None = None
    card_amount: str | None = None
    change_amount: str | None = None
    discount: str | None = None
    status_text: str = "TO'LANGAN"
    footer_lines: list[str] = Field(default_factory=list)
    show_items: bool = True
    show_totals: bool = True


class PreviewOut(BaseModel):
    paper_width_mm: int
    chars_per_line: int
    line_count: int
    approx_height_mm: float
    lines: list[PreviewLine]
    plain_text: str
    sample_context: dict[str, str]
    ticket: TicketOut | None = None


class TextStatsOut(BaseModel):
    length: int
    chars_per_line: int
    lines_needed: int
    fits_one_line: bool
    overflow: int


class SendRequest(BaseModel):
    channels: list[Literal["sms", "telegram", "print"]] = Field(default_factory=list)
    phone: str | None = None
    telegram_chat_id: str | None = None


class SendResult(BaseModel):
    sale_id: int
    results: list[dict[str, Any]]


class DirectPrintRequest(BaseModel):
    """Brauzer oynasisiz — Windows Xprinterga GDI (Qoshida) / RAW."""

    paper_width_mm: int = Field(default=58, ge=40, le=120)
    printer_name: str | None = Field(default=None, max_length=120)
    lines: list[dict[str, Any]] = Field(default_factory=list)
    plain_text: str | None = None
    sale_id: int | None = None
    ticket: dict[str, Any] | None = None


class DirectPrintResult(BaseModel):
    ok: bool
    printer: str | None = None
    detail: str | None = None
