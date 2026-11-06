from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class ReservationSettingsOut(BaseModel):
    tenant_id: int
    is_active: bool
    default_hold_hours: int
    deposit_percent: Decimal
    require_customer: bool
    require_deposit: bool
    auto_hold_stock: bool
    updated_at: datetime | None = None

    model_config = {"from_attributes": True}


class ReservationSettingsUpdate(BaseModel):
    is_active: bool | None = None
    default_hold_hours: int | None = Field(default=None, ge=1, le=720)
    deposit_percent: Decimal | None = Field(default=None, ge=0, le=100)
    require_customer: bool | None = None
    require_deposit: bool | None = None
    auto_hold_stock: bool | None = None


class ReservationLineIn(BaseModel):
    stock_item_id: int
    product_id: int | None = None
    product_name: str | None = None
    product_barcode: str | None = None
    qty: Decimal = Field(gt=0)
    unit_price: Decimal = Field(ge=0)


class ReservationCreate(BaseModel):
    customer_id: int | None = None
    customer_name: str | None = None
    customer_phone: str | None = None
    deposit_amount: Decimal | None = Field(default=None, ge=0)
    deposit_method: Literal["cash", "card", "mixed", "none"] | None = None
    note: str | None = None
    confirm: bool = False  # True → darhol held
    lines: list[ReservationLineIn] = Field(min_length=1)


class ReservationUpdate(BaseModel):
    customer_id: int | None = None
    customer_name: str | None = None
    customer_phone: str | None = None
    deposit_amount: Decimal | None = Field(default=None, ge=0)
    deposit_method: Literal["cash", "card", "mixed", "none"] | None = None
    note: str | None = None
    lines: list[ReservationLineIn] | None = None


class ReservationConfirmIn(BaseModel):
    deposit_amount: Decimal | None = Field(default=None, ge=0)
    deposit_method: Literal["cash", "card", "mixed", "none"] | None = None
    hold_hours: int | None = Field(default=None, ge=1, le=720)


class ReservationAssignCourierIn(BaseModel):
    supplier_id: int
    supplier_name: str
    supplier_phone: str | None = None


class ReservationFulfillIn(BaseModel):
    payment_method: Literal["cash", "card", "mixed"] = "cash"
    cash_amount: Decimal = Field(default=Decimal("0"), ge=0)
    card_amount: Decimal = Field(default=Decimal("0"), ge=0)
    supplier_id: int | None = None
    supplier_name: str | None = None
    supplier_phone: str | None = None


class ReservationLineOut(BaseModel):
    id: int
    stock_item_id: int
    product_id: int
    product_name: str
    product_barcode: str | None
    qty: Decimal
    unit_price: Decimal
    line_total: Decimal

    model_config = {"from_attributes": True}


class ReservationOut(BaseModel):
    id: int
    tenant_id: int
    status: str
    customer_id: int | None
    customer_name: str | None
    customer_phone: str | None
    subtotal: Decimal
    deposit_amount: Decimal
    deposit_method: str | None
    remaining_amount: Decimal = Decimal("0")
    hold_until: datetime | None
    stock_held: bool
    sale_id: int | None
    supplier_id: int | None = None
    supplier_name: str | None = None
    supplier_phone: str | None = None
    courier_assigned_at: datetime | None = None
    note: str | None
    lines_count: int = 0
    created_by_actor: str
    created_by_id: int | None
    created_by_name: str
    created_at: datetime
    updated_at: datetime
    confirmed_at: datetime | None = None
    fulfilled_at: datetime | None = None
    lines: list[ReservationLineOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class ReservationPageOut(BaseModel):
    items: list[ReservationOut]
    total: int
    page: int
    page_size: int
    pages: int
    held_count: int = 0
    draft_count: int = 0
