from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

ExpenseCategory = Literal[
    "rent", "salary", "utilities", "supply", "transport", "tax", "other"
]
ExpensePayMethod = Literal["cash", "card", "transfer"]


class ExpenseCreate(BaseModel):
    category: ExpenseCategory = "other"
    title: str = Field(min_length=1, max_length=200)
    amount: Decimal = Field(gt=0)
    pay_method: ExpensePayMethod = "cash"
    spent_on: date
    note: str | None = None


class ExpenseUpdate(BaseModel):
    category: ExpenseCategory | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    amount: Decimal | None = Field(default=None, gt=0)
    pay_method: ExpensePayMethod | None = None
    spent_on: date | None = None
    note: str | None = None


class ExpenseOut(BaseModel):
    id: int
    tenant_id: int
    category: str
    title: str
    amount: Decimal
    pay_method: str
    spent_on: date
    note: str | None
    created_by_name: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ExpensePageOut(BaseModel):
    items: list[ExpenseOut]
    total: int
    page: int
    page_size: int
    pages: int
    expenses_total: Decimal = Decimal("0")


class CategorySliceOut(BaseModel):
    category: str
    label: str
    amount: Decimal
    share: Decimal = Decimal("0")


class FinanceOverviewOut(BaseModel):
    date_from: date
    date_to: date
    sales_total: Decimal = Decimal("0")
    returns_total: Decimal = Decimal("0")
    net_sales: Decimal = Decimal("0")
    expenses_total: Decimal = Decimal("0")
    profit: Decimal = Decimal("0")
    credit_payments: Decimal = Decimal("0")
    open_debt: Decimal = Decimal("0")
    by_category: list[CategorySliceOut] = Field(default_factory=list)
