from datetime import datetime

from pydantic import BaseModel, Field


class AdminBase(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=32)
    username: str = Field(min_length=3, max_length=64)


class AdminCreate(AdminBase):
    password: str = Field(min_length=6, max_length=128)


class AdminUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=7, max_length=32)
    username: str | None = Field(default=None, min_length=3, max_length=64)
    password: str | None = Field(default=None, min_length=6, max_length=128)


class AdminOut(AdminBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
