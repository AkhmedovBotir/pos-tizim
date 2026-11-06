from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from stock.models import StockReceipt, StockReceiptLine
from suppliers.deps import StoreActor
from suppliers.models import Supplier
from suppliers.schemas import (
    SupplierCreate,
    SupplierOut,
    SupplierPageOut,
    SupplierUpdate,
)


def _dec(value: object, default: str = "0") -> Decimal:
    if value is None:
        return Decimal(default)
    return Decimal(str(value))


def _page_meta(total: int, page: int, page_size: int) -> tuple[int, int, int]:
    page = max(1, page)
    page_size = min(100, max(1, page_size))
    pages = max(1, (total + page_size - 1) // page_size) if total else 1
    if page > pages:
        page = pages
    return page, page_size, pages


class SupplierService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _receipt_stats(self, tenant_id: int, supplier_ids: list[int]) -> dict[int, tuple[int, Decimal]]:
        if not supplier_ids:
            return {}
        # count receipts + sum of line totals (qty * buy_price)
        count_rows = self.db.execute(
            select(StockReceipt.supplier_id, func.count(StockReceipt.id))
            .where(
                StockReceipt.tenant_id == tenant_id,
                StockReceipt.supplier_id.in_(supplier_ids),
            )
            .group_by(StockReceipt.supplier_id)
        ).all()
        counts = {int(sid): int(cnt) for sid, cnt in count_rows if sid is not None}

        total_rows = self.db.execute(
            select(
                StockReceipt.supplier_id,
                func.coalesce(
                    func.sum(
                        StockReceiptLine.qty
                        * func.coalesce(StockReceiptLine.buy_price, 0)
                    ),
                    0,
                ),
            )
            .join(StockReceiptLine, StockReceiptLine.receipt_id == StockReceipt.id)
            .where(
                StockReceipt.tenant_id == tenant_id,
                StockReceipt.supplier_id.in_(supplier_ids),
            )
            .group_by(StockReceipt.supplier_id)
        ).all()
        totals = {int(sid): _dec(amt) for sid, amt in total_rows if sid is not None}

        out: dict[int, tuple[int, Decimal]] = {}
        for sid in supplier_ids:
            out[sid] = (counts.get(sid, 0), totals.get(sid, Decimal("0")))
        return out

    def _to_out(
        self, row: Supplier, receipts_count: int = 0, receipts_total: Decimal | None = None
    ) -> SupplierOut:
        return SupplierOut(
            id=row.id,
            tenant_id=row.tenant_id,
            name=row.name,
            phone=row.phone,
            address=row.address,
            note=row.note,
            is_active=row.is_active,
            receipts_count=receipts_count,
            receipts_total=(receipts_total or Decimal("0")).quantize(Decimal("0.01")),
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    def get_model(self, tenant_id: int, supplier_id: int) -> Supplier:
        row = self.db.scalar(
            select(Supplier).where(Supplier.id == supplier_id, Supplier.tenant_id == tenant_id)
        )
        if not row:
            raise HTTPException(status_code=404, detail="Yetkazib beruvchi topilmadi")
        return row

    def list_suppliers(
        self,
        tenant_id: int,
        *,
        page: int = 1,
        page_size: int = 50,
        q: str | None = None,
        active_only: bool = False,
    ) -> SupplierPageOut:
        filters = [Supplier.tenant_id == tenant_id]
        if active_only:
            filters.append(Supplier.is_active.is_(True))
        term = (q or "").strip()
        if term:
            filters.append(
                or_(
                    Supplier.name.ilike(f"%{term}%"),
                    Supplier.phone.ilike(f"%{term}%"),
                    Supplier.address.ilike(f"%{term}%"),
                )
            )

        total = int(
            self.db.scalar(select(func.count()).select_from(Supplier).where(*filters)) or 0
        )
        page, page_size, pages = _page_meta(total, page, page_size)
        rows = list(
            self.db.scalars(
                select(Supplier)
                .where(*filters)
                .order_by(Supplier.name.asc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        stats = self._receipt_stats(tenant_id, [r.id for r in rows])
        return SupplierPageOut(
            items=[
                self._to_out(r, *stats.get(r.id, (0, Decimal("0")))) for r in rows
            ],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    def create(self, actor: StoreActor, payload: SupplierCreate) -> SupplierOut:
        name = payload.name.strip()
        if not name:
            raise HTTPException(status_code=400, detail="Nom majburiy")
        row = Supplier(
            tenant_id=actor.tenant_id,
            name=name,
            phone=(payload.phone or "").strip() or None,
            address=(payload.address or "").strip() or None,
            note=(payload.note or "").strip() or None,
            is_active=True,
        )
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return self._to_out(row)

    def update(self, actor: StoreActor, supplier_id: int, payload: SupplierUpdate) -> SupplierOut:
        row = self.get_model(actor.tenant_id, supplier_id)
        data = payload.model_dump(exclude_unset=True)
        if "name" in data and data["name"] is not None:
            name = str(data["name"]).strip()
            if not name:
                raise HTTPException(status_code=400, detail="Nom bo‘sh bo‘lmasin")
            row.name = name
        if "phone" in data:
            row.phone = (str(data["phone"]).strip() if data["phone"] else None) or None
        if "address" in data:
            row.address = (str(data["address"]).strip() if data["address"] else None) or None
        if "note" in data:
            row.note = (str(data["note"]).strip() if data["note"] else None) or None
        if "is_active" in data and data["is_active"] is not None:
            row.is_active = bool(data["is_active"])
        self.db.commit()
        self.db.refresh(row)
        stats = self._receipt_stats(actor.tenant_id, [row.id])
        return self._to_out(row, *stats.get(row.id, (0, Decimal("0"))))

    def get(self, tenant_id: int, supplier_id: int) -> SupplierOut:
        row = self.get_model(tenant_id, supplier_id)
        stats = self._receipt_stats(tenant_id, [row.id])
        return self._to_out(row, *stats.get(row.id, (0, Decimal("0"))))
