from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from credit.schemas import CustomerOut


class LoyaltySettingsOut(BaseModel):
    tenant_id: int
    is_active: bool
    earn_amount: Decimal
    earn_points: Decimal
    redeem_point_value: Decimal
    min_redeem_points: Decimal
    updated_at: datetime | None = None

    model_config = {"from_attributes": True}


class LoyaltySettingsUpdate(BaseModel):
    is_active: bool | None = None
    earn_amount: Decimal | None = Field(default=None, gt=0)
    earn_points: Decimal | None = Field(default=None, gt=0)
    redeem_point_value: Decimal | None = Field(default=None, gt=0)
    min_redeem_points: Decimal | None = Field(default=None, ge=0)


class LoyaltyLedgerOut(BaseModel):
    id: int
    customer_id: int
    entry_type: str
    points: Decimal
    balance_after: Decimal
    sale_id: int | None
    note: str | None
    created_by_name: str
    created_at: datetime

    model_config = {"from_attributes": True}


class LoyaltyAdjustIn(BaseModel):
    points: Decimal  # + qo‘shish, − ayirish
    note: str | None = None


class LoyaltyCustomerOut(BaseModel):
    customer: CustomerOut
    sales_count: int = 0
    sales_total: Decimal = Decimal("0")


class LoyaltyCustomerPageOut(BaseModel):
    items: list[LoyaltyCustomerOut]
    total: int
    page: int
    page_size: int
    pages: int
    members_count: int = 0
    points_total: Decimal = Decimal("0")


class LoyaltySaleBrief(BaseModel):
    id: int
    total: Decimal
    payment_method: str
    status: str
    created_at: datetime
    discount: Decimal = Decimal("0")


class LoyaltyProfileOut(BaseModel):
    customer: CustomerOut
    sales_count: int = 0
    sales_total: Decimal = Decimal("0")
    ledger: list[LoyaltyLedgerOut] = Field(default_factory=list)
    recent_sales: list[LoyaltySaleBrief] = Field(default_factory=list)
    settings: LoyaltySettingsOut
