from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


MarketTemplate = Literal["classic", "modern", "compact"]


class MarketTemplateInfo(BaseModel):
    id: MarketTemplate
    name: str
    description: str


class MarketSettingsOut(BaseModel):
    tenant_id: int
    is_enabled: bool
    slug: str | None
    template: str
    title: str | None
    tagline: str | None
    phone: str | None
    address: str | None
    welcome_text: str | None
    auto_confirm: bool
    show_stock_qty: bool
    public_path: str | None = None
    updated_at: datetime | None = None

    model_config = {"from_attributes": True}


class MarketSettingsUpdate(BaseModel):
    is_enabled: bool | None = None
    slug: str | None = Field(default=None, max_length=64)
    template: MarketTemplate | None = None
    title: str | None = Field(default=None, max_length=160)
    tagline: str | None = Field(default=None, max_length=240)
    phone: str | None = Field(default=None, max_length=32)
    address: str | None = None
    welcome_text: str | None = None
    auto_confirm: bool | None = None
    show_stock_qty: bool | None = None


class MarketProductOut(BaseModel):
    stock_item_id: int
    product_id: int
    name: str
    barcode: str | None = None
    image_url: str | None = None
    sell_price: Decimal
    qty: Decimal | None = None


class MarketPublicOut(BaseModel):
    slug: str
    title: str
    tagline: str | None
    phone: str | None
    address: str | None
    welcome_text: str | None
    template: str
    show_stock_qty: bool
    products: list[MarketProductOut] = Field(default_factory=list)


class MarketOrderLineIn(BaseModel):
    stock_item_id: int
    qty: Decimal = Field(gt=0)


class MarketOrderCreate(BaseModel):
    customer_name: str = Field(min_length=1, max_length=160)
    customer_phone: str | None = Field(default=None, max_length=32)
    note: str | None = None
    lines: list[MarketOrderLineIn] = Field(min_length=1)


class MarketOrderOut(BaseModel):
    reservation_id: int
    status: str
    subtotal: Decimal
    message: str
