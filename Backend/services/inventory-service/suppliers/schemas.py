from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class SupplierCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    phone: str | None = None
    address: str | None = None
    note: str | None = None


class SupplierUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    phone: str | None = None
    address: str | None = None
    note: str | None = None
    is_active: bool | None = None


class SupplierOut(BaseModel):
    id: int
    tenant_id: int
    name: str
    phone: str | None
    address: str | None
    note: str | None
    is_active: bool
    receipts_count: int = 0
    receipts_total: Decimal = Decimal("0")
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class SupplierPageOut(BaseModel):
    items: list[SupplierOut]
    total: int
    page: int
    page_size: int
    pages: int
