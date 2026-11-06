from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class StockItemOut(BaseModel):
    id: int
    tenant_id: int
    branch_id: int = 0
    product_id: int
    product_name: str
    product_barcode: str | None
    mxik_code: str | None
    image_url: str | None = None
    qty: Decimal
    min_qty: Decimal
    sell_price: Decimal
    buy_price: Decimal | None
    is_active: bool
    is_low: bool = False
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class StockPageOut(BaseModel):
    items: list[StockItemOut]
    total: int
    page: int
    page_size: int
    pages: int


class StockLinkCreate(BaseModel):
    """Katalog mahsulotini omborga qo‘shish."""

    product_id: int
    sell_price: Decimal = Field(ge=0)
    min_qty: Decimal = Field(default=Decimal("0"), ge=0)
    qty: Decimal = Field(default=Decimal("0"), ge=0)
    buy_price: Decimal | None = Field(default=None, ge=0)


class StockItemUpdate(BaseModel):
    sell_price: Decimal | None = Field(default=None, ge=0)
    min_qty: Decimal | None = Field(default=None, ge=0)
    buy_price: Decimal | None = Field(default=None, ge=0)
    is_active: bool | None = None


class StockAdjustIn(BaseModel):
    delta_qty: Decimal
    reason: str | None = None


class StockConsumeLineIn(BaseModel):
    stock_item_id: int
    qty: Decimal = Field(gt=0)


class StockConsumeIn(BaseModel):
    """Savdo uchun qoldiqdan ayirish."""

    lines: list[StockConsumeLineIn] = Field(min_length=1)
    reason: str | None = None


class StockConsumeLineOut(BaseModel):
    stock_item_id: int
    product_id: int
    product_name: str
    product_barcode: str | None
    mxik_code: str | None
    qty: Decimal
    unit_price: Decimal
    line_total: Decimal


class StockConsumeOut(BaseModel):
    lines: list[StockConsumeLineOut]


class StockRestoreLineIn(BaseModel):
    stock_item_id: int
    qty: Decimal = Field(gt=0)


class StockRestoreIn(BaseModel):
    """Qaytarish — qoldiqqa qaytarish."""

    lines: list[StockRestoreLineIn] = Field(min_length=1)
    reason: str | None = None


class StockRestoreOut(BaseModel):
    lines: list[StockConsumeLineOut]


class ReceiptLineIn(BaseModel):
    product_id: int
    qty: Decimal = Field(gt=0)
    buy_price: Decimal | None = Field(default=None, ge=0)
    sell_price: Decimal | None = Field(default=None, ge=0)


class ReceiptCreate(BaseModel):
    note: str | None = None
    supplier_id: int | None = None
    lines: list[ReceiptLineIn] = Field(min_length=1)


class ReceiptLineOut(BaseModel):
    id: int
    stock_item_id: int
    product_id: int
    product_name: str
    qty: Decimal
    buy_price: Decimal | None
    sell_price: Decimal | None

    model_config = {"from_attributes": True}


class ReceiptOut(BaseModel):
    id: int
    tenant_id: int
    supplier_id: int | None = None
    supplier_name: str | None = None
    note: str | None
    created_by_actor: str
    created_by_id: int | None
    created_by_name: str
    created_at: datetime
    lines: list[ReceiptLineOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}
