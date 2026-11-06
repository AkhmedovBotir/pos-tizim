from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from sqlalchemy.orm import Session

from categories.deps import require_admin, require_catalog_reader
from core.database import get_db
from products.schemas import ProductCreate, ProductOut, ProductPageOut, ProductUpdate
from products.service import ProductService
from products.storage import MAX_IMAGES

router = APIRouter(prefix="/products", tags=["products"])


@router.get("", response_model=ProductPageOut)
def list_products(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    q: str | None = Query(None),
    subcategory_id: int | None = Query(None),
    category_id: int | None = Query(None),
    db: Session = Depends(get_db),
    _: dict = Depends(require_catalog_reader),
) -> ProductPageOut:
    return ProductService(db).list_products(
        page=page,
        page_size=page_size,
        q=q,
        subcategory_id=subcategory_id,
        category_id=category_id,
    )


@router.get("/images-map", response_model=dict[str, str])
def get_products_images_map(
    ids: str = Query("", description="Vergul bilan ajratilgan product_id lar"),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    parsed: list[int] = []
    for part in ids.split(","):
        part = part.strip()
        if part.isdigit():
            parsed.append(int(part))
    return ProductService(db).get_primary_images_map(parsed[:500])


@router.post("", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> ProductOut:
    return ProductService(db).create_product(payload)


@router.post("/{product_id}/images", response_model=ProductOut)
async def upload_product_images(
    product_id: int,
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> ProductOut:
    if len(files) < 1:
        from fastapi import HTTPException

        raise HTTPException(status_code=400, detail="Kamida 1 ta rasm yuklang")
    if len(files) > MAX_IMAGES:
        from fastapi import HTTPException

        raise HTTPException(status_code=400, detail=f"Bir martada max {MAX_IMAGES} ta")
    return ProductService(db).add_images(product_id, files)


@router.delete("/{product_id}/images/{image_id}", response_model=ProductOut)
def delete_product_image(
    product_id: int,
    image_id: int,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> ProductOut:
    return ProductService(db).delete_image(product_id, image_id)


@router.get("/{product_id}", response_model=ProductOut)
def get_product(
    product_id: int,
    db: Session = Depends(get_db),
    _: dict = Depends(require_catalog_reader),
) -> ProductOut:
    return ProductService(db).get_product_out(product_id)


@router.put("/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> ProductOut:
    return ProductService(db).update_product(product_id, payload)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> None:
    ProductService(db).delete_product(product_id)
