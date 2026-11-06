from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


PayMode = Literal["salary", "kpi", "salary_kpi"]
SubjectType = Literal["owner", "employee"]


class PayrollProfileOut(BaseModel):
    id: int
    tenant_id: int
    subject_type: SubjectType
    employee_id: int | None
    display_name: str
    pay_mode: PayMode
    fixed_salary: Decimal
    kpi_percent: Decimal
    is_active: bool
    note: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PayrollProfileUpsert(BaseModel):
    subject_type: SubjectType = "employee"
    employee_id: int | None = None
    display_name: str = Field(min_length=1, max_length=160)
    pay_mode: PayMode = "salary"
    fixed_salary: Decimal = Field(default=Decimal("0"), ge=0)
    kpi_percent: Decimal = Field(default=Decimal("0"), ge=0, le=100)
    is_active: bool = True
    note: str | None = Field(default=None, max_length=500)


class PayrollProfileUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=160)
    pay_mode: PayMode | None = None
    fixed_salary: Decimal | None = Field(default=None, ge=0)
    kpi_percent: Decimal | None = Field(default=None, ge=0, le=100)
    is_active: bool | None = None
    note: str | None = Field(default=None, max_length=500)


class PayrollPersonRow(BaseModel):
    subject_type: SubjectType
    employee_id: int | None
    display_name: str
    pay_mode: PayMode | None
    fixed_salary: Decimal
    kpi_percent: Decimal
    profile_id: int | None
    is_active: bool
    sales_count: int
    sales_total: Decimal
    salary_part: Decimal
    kpi_part: Decimal
    payout_total: Decimal
    has_profile: bool


class PayrollCalcOut(BaseModel):
    date_from: date
    date_to: date
    people: list[PayrollPersonRow]
    total_sales: Decimal
    total_salary: Decimal
    total_kpi: Decimal
    total_payout: Decimal
