from datetime import datetime

from pydantic import BaseModel, Field


class SubcategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=2000)
    code: str | None = Field(default=None, max_length=64)
    description: str | None = Field(default=None, max_length=2000)
    sort_order: int = 0
    is_active: bool = True


class SubcategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=2000)
    code: str | None = Field(default=None, max_length=64)
    description: str | None = Field(default=None, max_length=2000)
    sort_order: int | None = None
    is_active: bool | None = None


class SubcategoryOut(BaseModel):
    id: int
    category_id: int
    name: str
    code: str | None
    description: str | None
    sort_order: int
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=2000)
    code: str | None = Field(default=None, max_length=64)
    description: str | None = Field(default=None, max_length=2000)
    sort_order: int = 0
    is_active: bool = True


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=2000)
    code: str | None = Field(default=None, max_length=64)
    description: str | None = Field(default=None, max_length=2000)
    sort_order: int | None = None
    is_active: bool | None = None


class CategoryOut(BaseModel):
    id: int
    name: str
    code: str | None
    description: str | None
    sort_order: int
    is_active: bool
    subcategories: list[SubcategoryOut] = Field(default_factory=list)
    subcategories_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class CategoryListItem(BaseModel):
    """Ro‘yxat uchun yengil model — barcha sublar yuklanmaydi."""

    id: int
    name: str
    code: str | None
    description: str | None
    sort_order: int
    is_active: bool
    subcategories_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class CategoryPageOut(BaseModel):
    items: list[CategoryListItem]
    total: int
    page: int
    page_size: int
    pages: int


class SubcategoryPageOut(BaseModel):
    items: list[SubcategoryOut]
    total: int
    page: int
    page_size: int
    pages: int
