from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

SupplyStatus = Literal["draft", "ordered", "received", "cancelled"]


class SupplySuggestionOut(BaseModel):
    stock_item_id: int
    product_id: int
    product_name: str
    product_barcode: str | None = None
    qty: Decimal
    min_qty: Decimal
    buy_price: Decimal | None = None
    sold_qty: Decimal = Decimal("0")
    daily_avg: Decimal = Decimal("0")
    suggested_qty: Decimal
    reason: str  # low | sales | both


class SupplySuggestionsOut(BaseModel):
    days: int
    cover_days: int
    sales_ok: bool = True
    items: list[SupplySuggestionOut] = Field(default_factory=list)


class SupplyOrderLineIn(BaseModel):
    stock_item_id: int | None = None
    product_id: int
    product_name: str | None = None
    qty: Decimal = Field(gt=0)
    buy_price: Decimal | None = Field(default=None, ge=0)


class SupplyOrderCreate(BaseModel):
    supplier_id: int | None = None
    note: str | None = None
    lines: list[SupplyOrderLineIn] = Field(min_length=1)


class SupplyOrderUpdate(BaseModel):
    supplier_id: int | None = None
    note: str | None = None
    lines: list[SupplyOrderLineIn] | None = None


class SupplyOrderLineOut(BaseModel):
    id: int
    stock_item_id: int | None
    product_id: int
    product_name: str
    qty: Decimal
    buy_price: Decimal | None

    model_config = {"from_attributes": True}


class SupplyOrderOut(BaseModel):
    id: int
    tenant_id: int
    supplier_id: int | None
    supplier_name: str | None
    status: str
    note: str | None
    receipt_id: int | None
    lines_count: int = 0
    lines_total: Decimal = Decimal("0")
    created_by_actor: str
    created_by_id: int | None
    created_by_name: str
    created_at: datetime
    updated_at: datetime
    ordered_at: datetime | None = None
    received_at: datetime | None = None
    lines: list[SupplyOrderLineOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class SupplyOrderPageOut(BaseModel):
    items: list[SupplyOrderOut]
    total: int
    page: int
    page_size: int
    pages: int
