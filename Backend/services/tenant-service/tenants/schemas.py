from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

TenantStatus = Literal["active", "trial", "inactive"]


class TenantBase(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    phone: str = Field(min_length=7, max_length=32)
    city: str = Field(min_length=2, max_length=80)
    address: str | None = Field(default=None, max_length=500)
    status: TenantStatus = "active"


class TenantCreate(TenantBase):
    password: str = Field(min_length=6, max_length=128)
    modules: list[str] = Field(default_factory=list)


class TenantUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    phone: str | None = Field(default=None, min_length=7, max_length=32)
    city: str | None = Field(default=None, min_length=2, max_length=80)
    address: str | None = Field(default=None, max_length=500)
    status: TenantStatus | None = None
    password: str | None = Field(default=None, min_length=6, max_length=128)
    modules: list[str] | None = None


class TenantOut(TenantBase):
    id: int
    store_code: str | None = None
    modules: list[str]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class StoreCodeLookupOut(BaseModel):
    id: int
    store_code: str
    name: str
    status: str
    phone: str | None = None
    city: str | None = None


class ModuleAccessUpdate(BaseModel):
    modules: list[str] = Field(default_factory=list)


class ModuleHotkeysUpdate(BaseModel):
    hotkeys: dict[str, str] = Field(default_factory=dict)


class StoreLoginRequest(BaseModel):
    phone: str
    password: str


class EmployeeSessionOut(BaseModel):
    id: int
    name: str
    phone: str
    role_id: int
    role_name: str
    role_code: str
    is_active: bool

    model_config = {"from_attributes": True}


class BranchSessionOut(BaseModel):
    id: int
    code: str
    name: str
    city: str | None = None
    is_main: bool
    is_active: bool

    model_config = {"from_attributes": True}


class StoreSessionOut(BaseModel):
    actor: str  # owner | employee
    tenant: TenantOut
    employee: EmployeeSessionOut | None = None
    modules: list[str] = Field(default_factory=list)
    module_hotkeys: dict[str, str] = Field(default_factory=dict)
    multi_branch_enabled: bool = False
    branches: list[BranchSessionOut] = Field(default_factory=list)
    active_branch: BranchSessionOut | None = None


class StoreLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str = "store"
    panel: str = "store"
    actor: str = "owner"
    tenant: TenantOut
    employee: EmployeeSessionOut | None = None
    modules: list[str] = Field(default_factory=list)
    module_hotkeys: dict[str, str] = Field(default_factory=dict)
    multi_branch_enabled: bool = False
    branches: list[BranchSessionOut] = Field(default_factory=list)
    active_branch: BranchSessionOut | None = None
