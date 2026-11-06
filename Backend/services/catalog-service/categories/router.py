from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from categories.deps import require_admin
from categories.schemas import (
    CategoryCreate,
    CategoryListItem,
    CategoryPageOut,
    CategoryUpdate,
    SubcategoryCreate,
    SubcategoryOut,
    SubcategoryPageOut,
    SubcategoryUpdate,
)
from categories.service import CategoryService
from core.database import get_db

router = APIRouter(prefix="/categories", tags=["categories"])


def _as_list_item(service: CategoryService, category) -> CategoryListItem:
    return CategoryListItem(
        id=category.id,
        name=category.name,
        code=category.code,
        description=category.description,
        sort_order=category.sort_order,
        is_active=category.is_active,
        subcategories_count=service.count_subcategories(category.id),
        created_at=category.created_at,
        updated_at=category.updated_at,
    )


@router.get("", response_model=CategoryPageOut)
def list_categories(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    q: str | None = Query(None, description="Nom yoki code bo‘yicha qidiruv"),
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> CategoryPageOut:
    return CategoryService(db).list_categories(page=page, page_size=page_size, q=q)


@router.post("", response_model=CategoryListItem, status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> CategoryListItem:
    service = CategoryService(db)
    category = service.create_category(payload)
    return _as_list_item(service, category)


@router.get("/{category_id}/subcategories", response_model=SubcategoryPageOut)
def list_subcategories(
    category_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    q: str | None = Query(None),
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> SubcategoryPageOut:
    return CategoryService(db).list_subcategories(
        category_id, page=page, page_size=page_size, q=q
    )


@router.get("/{category_id}", response_model=CategoryListItem)
def get_category(
    category_id: int,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> CategoryListItem:
    service = CategoryService(db)
    return _as_list_item(service, service.get_category(category_id))


@router.put("/{category_id}", response_model=CategoryListItem)
def update_category(
    category_id: int,
    payload: CategoryUpdate,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> CategoryListItem:
    service = CategoryService(db)
    category = service.update_category(category_id, payload)
    return _as_list_item(service, category)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
    category_id: int,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> None:
    CategoryService(db).delete_category(category_id)


@router.post(
    "/{category_id}/subcategories",
    response_model=SubcategoryOut,
    status_code=status.HTTP_201_CREATED,
)
def create_subcategory(
    category_id: int,
    payload: SubcategoryCreate,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> SubcategoryOut:
    return CategoryService(db).create_subcategory(category_id, payload)


@router.put("/subcategories/{subcategory_id}", response_model=SubcategoryOut)
def update_subcategory(
    subcategory_id: int,
    payload: SubcategoryUpdate,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> SubcategoryOut:
    return CategoryService(db).update_subcategory(subcategory_id, payload)


@router.delete("/subcategories/{subcategory_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subcategory(
    subcategory_id: int,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> None:
    CategoryService(db).delete_subcategory(subcategory_id)
