from datetime import datetime

from pydantic import BaseModel, Field


class EmployeeCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=32)
    password: str = Field(min_length=6, max_length=128)
    role_id: int = Field(gt=0)
    modules: list[str] = Field(default_factory=list)


class EmployeeUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=7, max_length=32)
    password: str | None = Field(default=None, min_length=6, max_length=128)
    role_id: int | None = Field(default=None, gt=0)
    modules: list[str] | None = None
    is_active: bool | None = None


class EmployeeOut(BaseModel):
    id: int
    tenant_id: int
    name: str
    phone: str
    role_id: int
    role_name: str
    role_code: str
    modules: list[str]
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
