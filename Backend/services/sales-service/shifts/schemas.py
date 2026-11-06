from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class ShiftOpenRequest(BaseModel):
    opening_cash: Decimal = Field(ge=0)
    note: str | None = Field(default=None, max_length=500)


class ShiftCloseRequest(BaseModel):
    closing_cash: Decimal = Field(ge=0)
    note: str | None = Field(default=None, max_length=500)


class ShiftOut(BaseModel):
    id: int
    tenant_id: int
    branch_id: int = 0
    opened_by_actor: str
    opened_by_id: int | None
    opened_by_name: str
    closed_by_actor: str | None
    closed_by_id: int | None
    closed_by_name: str | None
    opening_cash: Decimal
    closing_cash: Decimal | None
    expected_cash: Decimal | None
    difference: Decimal | None
    note: str | None
    status: str
    opened_at: datetime
    closed_at: datetime | None

    model_config = {"from_attributes": True}
