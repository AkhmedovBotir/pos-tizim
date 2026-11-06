from fastapi import HTTPException, UploadFile
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from categories.models import Subcategory
from products.models import Product, ProductImage
from products.schemas import (
    ProductCreate,
    ProductImageOut,
    ProductOut,
    ProductPageOut,
    ProductUpdate,
)
from products.storage import (
    MAX_IMAGES,
    delete_file,
    delete_product_folder,
    media_url,
    save_product_image,
)


def _page_meta(total: int, page: int, page_size: int) -> tuple[int, int, int]:
    page = max(1, page)
    page_size = min(100, max(1, page_size))
    pages = max(1, (total + page_size - 1) // page_size) if total else 1
    if page > pages:
        page = pages
    return page, page_size, pages


def _clean(value: str | None) -> str | None:
    if value is None:
        return None
    text = value.strip()
    return text or None


class ProductService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _image_out(self, image: ProductImage) -> ProductImageOut:
        return ProductImageOut(
            id=image.id,
            url=media_url(image.file_path),
            sort_order=image.sort_order,
        )

    def _to_out(self, product: Product) -> ProductOut:
        sub = product.subcategory
        category = sub.category if sub is not None else None
        images = list(product.images or [])
        return ProductOut(
            id=product.id,
            mxik_code=product.mxik_code,
            name=product.name,
            barcode=product.barcode,
            brand=product.brand,
            attribute=product.attribute,
            subcategory_id=product.subcategory_id,
            category_id=category.id if category else None,
            category_name=category.name if category else None,
            subcategory_name=sub.name if sub else None,
            unit_group=product.unit_group,
            unit=product.unit,
            package=product.package,
            recommended_unit_group=product.recommended_unit_group,
            recommended_unit=product.recommended_unit,
            privilege_id=product.privilege_id,
            is_active=product.is_active,
            images=[self._image_out(img) for img in images],
            created_at=product.created_at,
            updated_at=product.updated_at,
        )

    def get_primary_images_map(self, product_ids: list[int]) -> dict[str, str]:
        if not product_ids:
            return {}
        rows = list(
            self.db.scalars(
                select(ProductImage)
                .where(ProductImage.product_id.in_(product_ids))
                .order_by(ProductImage.sort_order.asc(), ProductImage.id.asc())
            ).all()
        )
        out: dict[str, str] = {}
        for img in rows:
            key = str(img.product_id)
            if key not in out and img.file_path:
                out[key] = media_url(img.file_path)
        return out

    def _ensure_subcategory(self, subcategory_id: int | None) -> None:
        if subcategory_id is None:
            return
        exists = self.db.get(Subcategory, subcategory_id)
        if not exists:
            raise HTTPException(status_code=400, detail="Subkategoriya topilmadi")

    def _load_options(self):
        return (
            joinedload(Product.subcategory).joinedload(Subcategory.category),
            selectinload(Product.images),
        )

    def list_products(
        self,
        *,
        page: int = 1,
        page_size: int = 50,
        q: str | None = None,
        subcategory_id: int | None = None,
        category_id: int | None = None,
    ) -> ProductPageOut:
        filters = []
        term = (q or "").strip()
        if term:
            like = f"%{term}%"
            filters.append(
                or_(
                    Product.name.ilike(like),
                    Product.mxik_code.ilike(like),
                    Product.barcode.ilike(like),
                    Product.brand.ilike(like),
                )
            )
        if subcategory_id is not None:
            filters.append(Product.subcategory_id == subcategory_id)
        if category_id is not None:
            filters.append(
                Product.subcategory_id.in_(
                    select(Subcategory.id).where(Subcategory.category_id == category_id)
                )
            )

        count_stmt = select(func.count()).select_from(Product)
        list_stmt = select(Product).options(*self._load_options())

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        total = int(self.db.scalar(count_stmt) or 0)
        page, page_size, pages = _page_meta(total, page, page_size)

        rows = list(
            self.db.scalars(
                list_stmt.order_by(Product.id.asc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
            .unique()
            .all()
        )

        return ProductPageOut(
            items=[self._to_out(p) for p in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    def get_product(self, product_id: int) -> Product:
        product = self.db.scalar(
            select(Product)
            .options(*self._load_options())
            .where(Product.id == product_id)
        )
        if not product:
            raise HTTPException(status_code=404, detail="Mahsulot topilmadi")
        return product

    def get_product_out(self, product_id: int) -> ProductOut:
        return self._to_out(self.get_product(product_id))

    def create_product(self, payload: ProductCreate) -> ProductOut:
        mxik = payload.mxik_code.strip()
        conflict = self.db.scalar(select(Product).where(Product.mxik_code == mxik))
        if conflict:
            raise HTTPException(status_code=400, detail="Bu MXIK kodi band")
        self._ensure_subcategory(payload.subcategory_id)

        product = Product(
            mxik_code=mxik,
            name=payload.name.strip(),
            barcode=_clean(payload.barcode),
            brand=_clean(payload.brand),
            attribute=_clean(payload.attribute),
            subcategory_id=payload.subcategory_id,
            unit_group=_clean(payload.unit_group),
            unit=_clean(payload.unit),
            package=_clean(payload.package),
            recommended_unit_group=_clean(payload.recommended_unit_group),
            recommended_unit=_clean(payload.recommended_unit),
            privilege_id=_clean(payload.privilege_id),
            is_active=payload.is_active,
        )
        self.db.add(product)
        self.db.commit()
        return self.get_product_out(product.id)

    def update_product(self, product_id: int, payload: ProductUpdate) -> ProductOut:
        product = self.get_product(product_id)
        data = payload.model_dump(exclude_unset=True)

        if "mxik_code" in data and data["mxik_code"] is not None:
            mxik = data["mxik_code"].strip()
            conflict = self.db.scalar(
                select(Product).where(Product.mxik_code == mxik, Product.id != product_id)
            )
            if conflict:
                raise HTTPException(status_code=400, detail="Bu MXIK kodi band")
            product.mxik_code = mxik
        if "name" in data and data["name"] is not None:
            product.name = data["name"].strip()
        if "barcode" in data:
            product.barcode = _clean(data["barcode"])
        if "brand" in data:
            product.brand = _clean(data["brand"])
        if "attribute" in data:
            product.attribute = _clean(data["attribute"])
        if "subcategory_id" in data:
            self._ensure_subcategory(data["subcategory_id"])
            product.subcategory_id = data["subcategory_id"]
        if "unit_group" in data:
            product.unit_group = _clean(data["unit_group"])
        if "unit" in data:
            product.unit = _clean(data["unit"])
        if "package" in data:
            product.package = _clean(data["package"])
        if "recommended_unit_group" in data:
            product.recommended_unit_group = _clean(data["recommended_unit_group"])
        if "recommended_unit" in data:
            product.recommended_unit = _clean(data["recommended_unit"])
        if "privilege_id" in data:
            product.privilege_id = _clean(data["privilege_id"])
        if "is_active" in data and data["is_active"] is not None:
            product.is_active = bool(data["is_active"])

        self.db.commit()
        return self.get_product_out(product_id)

    def delete_product(self, product_id: int) -> None:
        product = self.get_product(product_id)
        self.db.delete(product)
        self.db.commit()
        delete_product_folder(product_id)

    def add_images(self, product_id: int, files: list[UploadFile]) -> ProductOut:
        product = self.get_product(product_id)
        current = len(product.images or [])
        if not files:
            raise HTTPException(status_code=400, detail="Kamida 1 ta rasm yuklang")
        if current + len(files) > MAX_IMAGES:
            raise HTTPException(
                status_code=400,
                detail=f"Maksimum {MAX_IMAGES} ta rasm. Hozir: {current}, qo‘shilmoqchi: {len(files)}",
            )

        next_order = max((img.sort_order for img in product.images), default=-1) + 1
        for upload in files:
            relative = save_product_image(product_id, upload)
            self.db.add(
                ProductImage(
                    product_id=product_id,
                    file_path=relative,
                    sort_order=next_order,
                )
            )
            next_order += 1

        self.db.commit()
        return self.get_product_out(product_id)

    def delete_image(self, product_id: int, image_id: int) -> ProductOut:
        product = self.get_product(product_id)
        image = next((img for img in product.images if img.id == image_id), None)
        if not image:
            raise HTTPException(status_code=404, detail="Rasm topilmadi")
        path = image.file_path
        self.db.delete(image)
        self.db.commit()
        delete_file(path)
        return self.get_product_out(product_id)
