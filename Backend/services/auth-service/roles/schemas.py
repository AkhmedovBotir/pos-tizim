from datetime import datetime

from pydantic import BaseModel, Field


class RoleBase(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    code: str = Field(min_length=2, max_length=64, pattern=r"^[a-z0-9_]+$")
    description: str | None = Field(default=None, max_length=500)
    is_active: bool = True


class RoleCreate(RoleBase):
    pass


class RoleUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    code: str | None = Field(default=None, min_length=2, max_length=64, pattern=r"^[a-z0-9_]+$")
    description: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None


class RoleOut(RoleBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
