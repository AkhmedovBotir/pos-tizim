from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class CustomerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    phone: str | None = None
    note: str | None = None


class CustomerUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    phone: str | None = None
    note: str | None = None
    is_active: bool | None = None


class CustomerOut(BaseModel):
    id: int
    tenant_id: int
    name: str
    phone: str | None
    note: str | None
    is_active: bool
    balance: Decimal = Decimal("0")
    total_charged: Decimal = Decimal("0")
    total_paid: Decimal = Decimal("0")
    loyalty_points: Decimal = Decimal("0")
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class CustomerPageOut(BaseModel):
    items: list[CustomerOut]
    total: int
    page: int
    page_size: int
    pages: int
    total_debt: Decimal = Decimal("0")
    debtors_count: int = 0


class CreditEntryOut(BaseModel):
    id: int
    customer_id: int
    entry_type: str
    amount: Decimal
    pay_method: str | None
    sale_id: int | None
    return_id: int | None
    shift_id: int | None
    note: str | None
    created_by_name: str
    created_at: datetime

    model_config = {"from_attributes": True}


class CreditPaymentIn(BaseModel):
    amount: Decimal = Field(gt=0)
    pay_method: Literal["cash", "card", "mixed"] = "cash"
    note: str | None = None


class CustomerDetailOut(BaseModel):
    customer: CustomerOut
    entries: list[CreditEntryOut]
