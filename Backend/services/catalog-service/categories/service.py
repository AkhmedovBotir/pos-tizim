from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from categories.models import Category, Subcategory
from categories.schemas import (
    CategoryCreate,
    CategoryListItem,
    CategoryPageOut,
    CategoryUpdate,
    SubcategoryCreate,
    SubcategoryPageOut,
    SubcategoryUpdate,
)


def _page_meta(total: int, page: int, page_size: int) -> tuple[int, int, int]:
    page = max(1, page)
    page_size = min(100, max(1, page_size))
    pages = max(1, (total + page_size - 1) // page_size) if total else 1
    if page > pages:
        page = pages
    return page, page_size, pages


class CategoryService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_categories(
        self,
        *,
        page: int = 1,
        page_size: int = 50,
        q: str | None = None,
    ) -> CategoryPageOut:
        filters = []
        term = (q or "").strip()
        if term:
            like = f"%{term}%"
            filters.append(
                or_(Category.name.ilike(like), Category.code.ilike(like))
            )

        count_stmt = select(func.count()).select_from(Category)
        if filters:
            count_stmt = count_stmt.where(*filters)
        total = int(self.db.scalar(count_stmt) or 0)

        page, page_size, pages = _page_meta(total, page, page_size)

        sub_count = (
            select(func.count(Subcategory.id))
            .where(Subcategory.category_id == Category.id)
            .correlate(Category)
            .scalar_subquery()
            .label("subcategories_count")
        )

        stmt = (
            select(Category, sub_count)
            .order_by(Category.sort_order.asc(), Category.id.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        if filters:
            stmt = stmt.where(*filters)

        items: list[CategoryListItem] = []
        for category, count in self.db.execute(stmt).all():
            items.append(
                CategoryListItem(
                    id=category.id,
                    name=category.name,
                    code=category.code,
                    description=category.description,
                    sort_order=category.sort_order,
                    is_active=category.is_active,
                    subcategories_count=int(count or 0),
                    created_at=category.created_at,
                    updated_at=category.updated_at,
                )
            )

        return CategoryPageOut(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    def list_subcategories(
        self,
        category_id: int,
        *,
        page: int = 1,
        page_size: int = 50,
        q: str | None = None,
    ) -> SubcategoryPageOut:
        self.get_category(category_id)

        filters = [Subcategory.category_id == category_id]
        term = (q or "").strip()
        if term:
            like = f"%{term}%"
            filters.append(
                or_(Subcategory.name.ilike(like), Subcategory.code.ilike(like))
            )

        total = int(
            self.db.scalar(
                select(func.count()).select_from(Subcategory).where(*filters)
            )
            or 0
        )
        page, page_size, pages = _page_meta(total, page, page_size)

        rows = list(
            self.db.scalars(
                select(Subcategory)
                .where(*filters)
                .order_by(Subcategory.sort_order.asc(), Subcategory.id.asc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )

        return SubcategoryPageOut(
            items=rows,
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    def get_category(self, category_id: int) -> Category:
        category = self.db.get(Category, category_id)
        if not category:
            raise HTTPException(status_code=404, detail="Kategoriya topilmadi")
        return category

    def _normalize_code(self, code: str | None) -> str | None:
        if code is None:
            return None
        value = code.strip().lower().replace(" ", "_")
        return value or None

    def count_subcategories(self, category_id: int) -> int:
        return int(
            self.db.scalar(
                select(func.count())
                .select_from(Subcategory)
                .where(Subcategory.category_id == category_id)
            )
            or 0
        )

    def create_category(self, payload: CategoryCreate) -> Category:
        code = self._normalize_code(payload.code)
        if code:
            exists = self.db.scalar(select(Category).where(Category.code == code))
            if exists:
                raise HTTPException(status_code=400, detail="Bu code band")

        category = Category(
            name=payload.name.strip(),
            code=code,
            description=(payload.description or "").strip() or None,
            sort_order=payload.sort_order,
            is_active=payload.is_active,
        )
        self.db.add(category)
        self.db.commit()
        self.db.refresh(category)
        return category

    def update_category(self, category_id: int, payload: CategoryUpdate) -> Category:
        category = self.get_category(category_id)
        data = payload.model_dump(exclude_unset=True)

        if "name" in data and data["name"] is not None:
            category.name = data["name"].strip()
        if "code" in data:
            code = self._normalize_code(data["code"])
            if code:
                conflict = self.db.scalar(
                    select(Category).where(Category.code == code, Category.id != category_id)
                )
                if conflict:
                    raise HTTPException(status_code=400, detail="Bu code band")
            category.code = code
        if "description" in data:
            desc = data["description"]
            category.description = (desc or "").strip() or None
        if "sort_order" in data and data["sort_order"] is not None:
            category.sort_order = int(data["sort_order"])
        if "is_active" in data and data["is_active"] is not None:
            category.is_active = bool(data["is_active"])

        self.db.commit()
        self.db.refresh(category)
        return category

    def delete_category(self, category_id: int) -> None:
        category = self.get_category(category_id)
        self.db.delete(category)
        self.db.commit()

    def get_subcategory(self, subcategory_id: int) -> Subcategory:
        item = self.db.get(Subcategory, subcategory_id)
        if not item:
            raise HTTPException(status_code=404, detail="Subkategoriya topilmadi")
        return item

    def create_subcategory(self, category_id: int, payload: SubcategoryCreate) -> Subcategory:
        self.get_category(category_id)
        name = payload.name.strip()
        conflict = self.db.scalar(
            select(Subcategory).where(
                Subcategory.category_id == category_id,
                Subcategory.name == name,
            )
        )
        if conflict:
            raise HTTPException(status_code=400, detail="Bu nom kategoriya ichida band")

        item = Subcategory(
            category_id=category_id,
            name=name,
            code=self._normalize_code(payload.code),
            description=(payload.description or "").strip() or None,
            sort_order=payload.sort_order,
            is_active=payload.is_active,
        )
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def update_subcategory(self, subcategory_id: int, payload: SubcategoryUpdate) -> Subcategory:
        item = self.get_subcategory(subcategory_id)
        data = payload.model_dump(exclude_unset=True)

        if "name" in data and data["name"] is not None:
            name = data["name"].strip()
            conflict = self.db.scalar(
                select(Subcategory).where(
                    Subcategory.category_id == item.category_id,
                    Subcategory.name == name,
                    Subcategory.id != subcategory_id,
                )
            )
            if conflict:
                raise HTTPException(status_code=400, detail="Bu nom kategoriya ichida band")
            item.name = name
        if "code" in data:
            item.code = self._normalize_code(data["code"])
        if "description" in data:
            desc = data["description"]
            item.description = (desc or "").strip() or None
        if "sort_order" in data and data["sort_order"] is not None:
            item.sort_order = int(data["sort_order"])
        if "is_active" in data and data["is_active"] is not None:
            item.is_active = bool(data["is_active"])

        self.db.commit()
        self.db.refresh(item)
        return item

    def delete_subcategory(self, subcategory_id: int) -> None:
        item = self.get_subcategory(subcategory_id)
        self.db.delete(item)
        self.db.commit()
