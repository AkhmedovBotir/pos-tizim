from datetime import date, datetime
from typing import Any
from decimal import Decimal

from pydantic import BaseModel, Field


class ReportSummaryOut(BaseModel):
    date_from: date
    date_to: date
    sales_count: int = 0
    sales_total: Decimal = Decimal("0")
    cash_total: Decimal = Decimal("0")
    card_total: Decimal = Decimal("0")
    credit_total: Decimal = Decimal("0")
    discount_total: Decimal = Decimal("0")
    returns_count: int = 0
    returns_total: Decimal = Decimal("0")
    net_sales: Decimal = Decimal("0")
    credit_payments: Decimal = Decimal("0")
    open_debt: Decimal = Decimal("0")
    avg_ticket: Decimal = Decimal("0")


class DailyRowOut(BaseModel):
    day: date
    sales_count: int = 0
    sales_total: Decimal = Decimal("0")
    cash_total: Decimal = Decimal("0")
    card_total: Decimal = Decimal("0")
    credit_total: Decimal = Decimal("0")
    returns_total: Decimal = Decimal("0")
    net_sales: Decimal = Decimal("0")


class DailyReportOut(BaseModel):
    date_from: date
    date_to: date
    items: list[DailyRowOut] = Field(default_factory=list)


class TopProductOut(BaseModel):
    product_id: int
    product_name: str
    qty: Decimal
    revenue: Decimal


class TopProductsOut(BaseModel):
    date_from: date
    date_to: date
    items: list[TopProductOut] = Field(default_factory=list)


class PaymentSliceOut(BaseModel):
    method: str
    label: str
    amount: Decimal
    share: Decimal = Decimal("0")


class PaymentBreakdownOut(BaseModel):
    date_from: date
    date_to: date
    items: list[PaymentSliceOut] = Field(default_factory=list)


class SoldProductQtyOut(BaseModel):
    product_id: int
    product_name: str
    qty: Decimal


class SoldByProductOut(BaseModel):
    date_from: date
    date_to: date
    items: list[SoldProductQtyOut] = Field(default_factory=list)


class ReportExportCreate(BaseModel):
    scope: str = "filtered"
    filters: dict[str, Any] = Field(default_factory=dict)


class ReportExportOut(BaseModel):
    id: str
    tenant_id: int
    created_by_name: str
    scope: str
    filters_summary: str
    status: str
    total_rows: int = 0
    total_amount: Decimal = Decimal("0")
    file_name: str | None = None
    download_url: str | None = None
    error_message: str | None = None
    created_at: datetime
    completed_at: datetime | None = None


class ReportExportListOut(BaseModel):
    items: list[ReportExportOut] = Field(default_factory=list)
    total: int = 0
