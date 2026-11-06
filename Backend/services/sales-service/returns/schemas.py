from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class ReturnLineIn(BaseModel):
    sale_line_id: int
    qty: Decimal = Field(gt=0)


class ReturnCreate(BaseModel):
    sale_id: int
    lines: list[ReturnLineIn] = Field(min_length=1)
    reason_type: Literal["defective", "wrong", "warranty", "other"] = "other"
    note: str | None = None
    refund_method: Literal["cash", "card", "mixed"] = "cash"


class ReturnLineOut(BaseModel):
    id: int
    sale_line_id: int
    stock_item_id: int
    product_id: int
    product_name: str
    qty: Decimal
    unit_price: Decimal
    line_total: Decimal

    model_config = {"from_attributes": True}


class ReturnOut(BaseModel):
    id: int
    tenant_id: int
    sale_id: int
    shift_id: int | None
    created_by_actor: str
    created_by_id: int | None
    created_by_name: str
    reason_type: str
    note: str | None
    refund_method: str
    refund_amount: Decimal
    created_at: datetime
    lines: list[ReturnLineOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}
