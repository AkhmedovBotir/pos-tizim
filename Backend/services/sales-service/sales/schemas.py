from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SaleLineIn(BaseModel):
    stock_item_id: int
    qty: Decimal = Field(gt=0)


class SaleCreate(BaseModel):
    lines: list[SaleLineIn] = Field(min_length=1)
    payment_method: Literal["cash", "card", "mixed", "credit"] = "cash"
    cash_amount: Decimal = Field(default=Decimal("0"), ge=0)
    card_amount: Decimal = Field(default=Decimal("0"), ge=0)
    discount: Decimal = Field(default=Decimal("0"), ge=0)
    note: str | None = None
    customer_id: int | None = None
    redeem_points: Decimal = Field(default=Decimal("0"), ge=0)
    client_uuid: str | None = Field(default=None, max_length=64)


class SaleLineOut(BaseModel):
    id: int
    stock_item_id: int
    product_id: int
    product_name: str
    product_barcode: str | None
    mxik_code: str | None
    qty: Decimal
    unit_price: Decimal
    line_total: Decimal
    qty_returned: Decimal = Decimal("0")
    qty_returnable: Decimal = Decimal("0")

    model_config = {"from_attributes": True}


class SaleOut(BaseModel):
    id: int
    tenant_id: int
    branch_id: int = 0
    shift_id: int
    sold_by_actor: str
    sold_by_id: int | None
    sold_by_name: str
    subtotal: Decimal
    discount: Decimal
    total: Decimal
    payment_method: str
    cash_amount: Decimal
    card_amount: Decimal
    change_amount: Decimal
    credit_amount: Decimal = Decimal("0")
    customer_id: int | None = None
    customer_name: str | None = None
    note: str | None
    status: str
    client_uuid: str | None = None
    created_at: datetime
    returned_amount: Decimal = Decimal("0")
    lines: list[SaleLineOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class SalePageOut(BaseModel):
    items: list[SaleOut]
    total: int
    page: int
    page_size: int
    pages: int
    total_amount: Decimal = Decimal("0")
    cash_total: Decimal = Decimal("0")
    card_total: Decimal = Decimal("0")


class PosCartLine(BaseModel):
    stock_item_id: int
    product_id: int
    product_name: str
    product_barcode: str | None = None
    image_url: str | None = None
    sell_price: Decimal
    qty: Decimal
    max_qty: Decimal = Decimal("999999")


class PosCartPayload(BaseModel):
    lines: list[PosCartLine] = Field(default_factory=list)
    payment_method: str = "cash"
    cash_amount: str = ""
    card_amount: str = ""
    discount: str = "0"
    customer_id: int | None = None
    redeem_points: str = ""
    note: str | None = None


class PosHeldCartPayload(BaseModel):
    model_config = ConfigDict(extra="allow")

    id: str
    heldAt: str = ""
    date: str = ""
    lines: list[dict] = Field(default_factory=list)
    total: float = 0.0
    subtotal: float = 0.0
    totalQty: float = 0.0
    paymentMethod: str = "cash"
    cashAmount: str = ""
    cardAmount: str = ""
    discount: str = "0"
    customer: dict | None = None
    redeemPoints: str = ""


