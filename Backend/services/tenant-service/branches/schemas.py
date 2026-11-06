from datetime import datetime

from pydantic import BaseModel, Field


class BranchCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    code: str | None = Field(default=None, max_length=32)
    city: str | None = Field(default=None, max_length=80)
    address: str | None = Field(default=None, max_length=500)
    phone: str | None = Field(default=None, max_length=32)


class BranchUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    code: str | None = Field(default=None, max_length=32)
    city: str | None = Field(default=None, max_length=80)
    address: str | None = Field(default=None, max_length=500)
    phone: str | None = Field(default=None, max_length=32)
    is_active: bool | None = None


class BranchOut(BaseModel):
    id: int
    tenant_id: int
    code: str
    name: str
    city: str | None
    address: str | None
    phone: str | None
    is_main: bool
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class HqBranchStat(BaseModel):
    branch: BranchOut
    note: str | None = None


class HqSummaryOut(BaseModel):
    multi_branch_enabled: bool
    branches: list[BranchOut]
    message: str
