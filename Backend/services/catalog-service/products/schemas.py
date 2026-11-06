from datetime import datetime

from pydantic import BaseModel, Field


class ProductImageOut(BaseModel):
    id: int
    url: str
    sort_order: int

    model_config = {"from_attributes": True}


class ProductCreate(BaseModel):
    mxik_code: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=5000)
    barcode: str | None = Field(default=None, max_length=64)
    brand: str | None = None
    attribute: str | None = None
    subcategory_id: int | None = None
    unit_group: str | None = None
    unit: str | None = None
    package: str | None = None
    recommended_unit_group: str | None = None
    recommended_unit: str | None = None
    privilege_id: str | None = Field(default=None, max_length=64)
    is_active: bool = True


class ProductUpdate(BaseModel):
    mxik_code: str | None = Field(default=None, min_length=1, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=5000)
    barcode: str | None = Field(default=None, max_length=64)
    brand: str | None = None
    attribute: str | None = None
    subcategory_id: int | None = None
    unit_group: str | None = None
    unit: str | None = None
    package: str | None = None
    recommended_unit_group: str | None = None
    recommended_unit: str | None = None
    privilege_id: str | None = Field(default=None, max_length=64)
    is_active: bool | None = None


class ProductOut(BaseModel):
    id: int
    mxik_code: str
    name: str
    barcode: str | None
    brand: str | None
    attribute: str | None
    subcategory_id: int | None
    category_id: int | None = None
    category_name: str | None = None
    subcategory_name: str | None = None
    unit_group: str | None
    unit: str | None
    package: str | None
    recommended_unit_group: str | None
    recommended_unit: str | None
    privilege_id: str | None
    is_active: bool
    images: list[ProductImageOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ProductPageOut(BaseModel):
    items: list[ProductOut]
    total: int
    page: int
    page_size: int
    pages: int
