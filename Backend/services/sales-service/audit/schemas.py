from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class AuditEventOut(BaseModel):
    id: int
    tenant_id: int
    action: str
    entity_type: str
    entity_id: int | None
    amount: Decimal | None
    summary: str
    detail: str | None
    created_by_name: str
    created_by_actor: str
    created_at: datetime

    model_config = {"from_attributes": True}


class AuditPageOut(BaseModel):
    items: list[AuditEventOut]
    total: int
    page: int
    page_size: int
    pages: int


class AuditSummaryOut(BaseModel):
    cancels_count: int = 0
    cancels_amount: Decimal = Decimal("0")
    discounts_count: int = 0
    discounts_amount: Decimal = Decimal("0")
    shift_diff_count: int = 0
    shift_diff_abs: Decimal = Decimal("0")
    events_total: int = 0


class SaleCancelIn(BaseModel):
    reason: str = Field(min_length=3, max_length=300)
