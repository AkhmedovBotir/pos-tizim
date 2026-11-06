from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session, selectinload

from stock.catalog_client import extract_primary_image, fetch_images_map, fetch_product
from stock.deps import StoreActor
from stock.models import StockAdjustment, StockItem, StockReceipt, StockReceiptLine
from stock.schemas import (
    ReceiptCreate,
    ReceiptOut,
    StockAdjustIn,
    StockConsumeIn,
    StockConsumeLineOut,
    StockConsumeOut,
    StockRestoreIn,
    StockRestoreOut,
    StockItemOut,
    StockItemUpdate,
    StockLinkCreate,
    StockPageOut,
)


def _page_meta(total: int, page: int, page_size: int) -> tuple[int, int, int]:
    page = max(1, page)
    page_size = min(100, max(1, page_size))
    pages = max(1, (total + page_size - 1) // page_size) if total else 1
    if page > pages:
        page = pages
    return page, page_size, pages


def _dec(value: Decimal | float | int | str | None, default: str = "0") -> Decimal:
    if value is None:
        return Decimal(default)
    return Decimal(str(value))


class StockService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _coerce_actor(self, actor: StoreActor | int) -> StoreActor:
        if isinstance(actor, int):
            return StoreActor(
                tenant_id=actor,
                actor="system",
                employee_id=None,
                name="System",
                phone="",
                modules=[],
                authorization="",
                branch_id=0,
                branch_is_main=False,
                multi_branch_enabled=False,
            )
        return actor

    def _claim_legacy(self, actor: StoreActor | int) -> None:
        """branch_id=0 (eski bitta ombor) yozuvlarini asosiy filialga bog‘lash."""
        actor = self._coerce_actor(actor)
        branch_id = getattr(actor, "branch_id", 0) or 0
        branch_is_main = bool(getattr(actor, "branch_is_main", False))
        if not branch_id or not branch_is_main:
            return
        self.db.execute(
            update(StockItem)
            .where(StockItem.tenant_id == actor.tenant_id, StockItem.branch_id == 0)
            .values(branch_id=branch_id)
        )
        self.db.execute(
            update(StockReceipt)
            .where(StockReceipt.tenant_id == actor.tenant_id, StockReceipt.branch_id == 0)
            .values(branch_id=branch_id)
        )
        self.db.execute(
            update(StockAdjustment)
            .where(
                StockAdjustment.tenant_id == actor.tenant_id,
                StockAdjustment.branch_id == 0,
            )
            .values(branch_id=branch_id)
        )
        self.db.commit()

    def _branch_filters(self, actor: StoreActor | int):
        actor = self._coerce_actor(actor)
        self._claim_legacy(actor)
        branch_id = getattr(actor, "branch_id", 0) or 0
        filters = [StockItem.tenant_id == actor.tenant_id]
        if branch_id:
            filters.append(StockItem.branch_id == branch_id)
        return filters

    def _sync_missing_images(self, items: list[StockItem]) -> None:
        missing = [it for it in items if not getattr(it, "image_url", None)]
        if not missing:
            return
        img_map = fetch_images_map([it.product_id for it in missing])
        if not img_map:
            return
        updated = False
        for it in missing:
            url = img_map.get(it.product_id)
            if url:
                it.image_url = url
                updated = True
        if updated:
            self.db.commit()

    def _to_out(self, item: StockItem) -> StockItemOut:
        return StockItemOut(
            id=item.id,
            tenant_id=item.tenant_id,
            branch_id=getattr(item, "branch_id", 0) or 0,
            product_id=item.product_id,
            product_name=item.product_name,
            product_barcode=item.product_barcode,
            mxik_code=item.mxik_code,
            image_url=getattr(item, "image_url", None),
            qty=item.qty,
            min_qty=item.min_qty,
            sell_price=item.sell_price,
            buy_price=item.buy_price,
            is_active=item.is_active,
            is_low=item.qty <= item.min_qty,
            created_at=item.created_at,
            updated_at=item.updated_at,
        )

    def list_stock(
        self,
        actor: StoreActor | int,
        *,
        page: int = 1,
        page_size: int = 50,
        q: str | None = None,
        low_only: bool = False,
        in_stock_only: bool = False,
        active_only: bool = False,
    ) -> StockPageOut:
        filters = list(self._branch_filters(actor))
        term = (q or "").strip()
        if term:
            like = f"%{term}%"
            filters.append(
                or_(
                    StockItem.product_name.ilike(like),
                    StockItem.product_barcode.ilike(like),
                    StockItem.mxik_code.ilike(like),
                )
            )
        if low_only:
            filters.append(StockItem.qty <= StockItem.min_qty)
        if active_only:
            filters.append(StockItem.is_active.is_(True))
        if in_stock_only:
            filters.append(StockItem.qty > 0)

        total = int(
            self.db.scalar(select(func.count()).select_from(StockItem).where(*filters)) or 0
        )
        page, page_size, pages = _page_meta(total, page, page_size)
        rows = list(
            self.db.scalars(
                select(StockItem)
                .where(*filters)
                .order_by(StockItem.product_name.asc(), StockItem.id.asc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        self._sync_missing_images(rows)
        return StockPageOut(
            items=[self._to_out(r) for r in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    def get_item(self, actor: StoreActor | int, item_id: int) -> StockItem:
        actor = self._coerce_actor(actor)
        self._claim_legacy(actor)
        branch_id = getattr(actor, "branch_id", 0) or 0
        filters = [
            StockItem.id == item_id,
            StockItem.tenant_id == actor.tenant_id,
        ]
        if branch_id:
            filters.append(StockItem.branch_id == branch_id)
        item = self.db.scalar(select(StockItem).where(*filters))
        if not item:
            raise HTTPException(status_code=404, detail="Ombor yozuvi topilmadi")
        return item

    def link_product(self, actor: StoreActor, payload: StockLinkCreate) -> StockItemOut:
        self._claim_legacy(actor)
        exists = self.db.scalar(
            select(StockItem).where(
                StockItem.tenant_id == actor.tenant_id,
                StockItem.branch_id == actor.branch_id,
                StockItem.product_id == payload.product_id,
            )
        )
        if exists:
            raise HTTPException(status_code=400, detail="Bu mahsulot omborda allaqachon bor")

        product = fetch_product(payload.product_id, actor.authorization)
        item = StockItem(
            tenant_id=actor.tenant_id,
            branch_id=actor.branch_id,
            product_id=int(product["id"]),
            product_name=str(product.get("name") or ""),
            product_barcode=product.get("barcode"),
            mxik_code=product.get("mxik_code"),
            image_url=extract_primary_image(product),
            qty=_dec(payload.qty),
            min_qty=_dec(payload.min_qty),
            sell_price=_dec(payload.sell_price),
            buy_price=_dec(payload.buy_price) if payload.buy_price is not None else None,
            is_active=True,
        )
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return self._to_out(item)

    def update_item(
        self, actor: StoreActor, item_id: int, payload: StockItemUpdate
    ) -> StockItemOut:
        item = self.get_item(actor, item_id)
        data = payload.model_dump(exclude_unset=True)
        if "sell_price" in data and data["sell_price"] is not None:
            item.sell_price = _dec(data["sell_price"])
        if "min_qty" in data and data["min_qty"] is not None:
            item.min_qty = _dec(data["min_qty"])
        if "buy_price" in data:
            item.buy_price = (
                _dec(data["buy_price"]) if data["buy_price"] is not None else None
            )
        if "is_active" in data and data["is_active"] is not None:
            item.is_active = bool(data["is_active"])
        self.db.commit()
        self.db.refresh(item)
        return self._to_out(item)

    def lookup(
        self,
        actor: StoreActor | int,
        *,
        barcode: str | None = None,
        q: str | None = None,
    ) -> StockItemOut | None:
        filters = [*self._branch_filters(actor), StockItem.is_active.is_(True)]
        code = (barcode or "").strip()
        if code:
            item = self.db.scalar(
                select(StockItem).where(
                    *filters,
                    StockItem.product_barcode == code,
                )
            )
            if item:
                self._sync_missing_images([item])
            return self._to_out(item) if item else None
        term = (q or "").strip()
        if not term:
            return None
        like = f"%{term}%"
        item = self.db.scalar(
            select(StockItem)
            .where(
                *filters,
                or_(
                    StockItem.product_name.ilike(like),
                    StockItem.product_barcode.ilike(like),
                    StockItem.mxik_code.ilike(like),
                ),
            )
            .order_by(StockItem.id.asc())
            .limit(1)
        )
        if item:
            self._sync_missing_images([item])
        return self._to_out(item) if item else None

    def consume(self, actor: StoreActor | int, payload: StockConsumeIn) -> StockConsumeOut:
        actor = self._coerce_actor(actor)
        result_lines: list[StockConsumeLineOut] = []
        reason = (payload.reason or "sale").strip() or "sale"

        for line in payload.lines:
            item = self.get_item(actor, line.stock_item_id)
            if not item.is_active:
                raise HTTPException(
                    status_code=400,
                    detail=f"Mahsulot nofaol: {item.product_name}",
                )
            qty = _dec(line.qty)
            if _dec(item.qty) < qty:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Yetarli qoldiq yo‘q: {item.product_name} "
                        f"(bor: {item.qty}, so‘ralgan: {qty})"
                    ),
                )
            item.qty = _dec(item.qty) - qty
            unit = _dec(item.sell_price)
            self.db.add(
                StockAdjustment(
                    tenant_id=actor.tenant_id,
                    branch_id=getattr(actor, "branch_id", 0) or getattr(item, "branch_id", 0) or 0,
                    stock_item_id=item.id,
                    product_id=item.product_id,
                    delta_qty=-qty,
                    reason=reason,
                    created_by_actor=actor.actor,
                    created_by_id=actor.employee_id,
                    created_by_name=actor.name,
                )
            )
            result_lines.append(
                StockConsumeLineOut(
                    stock_item_id=item.id,
                    product_id=item.product_id,
                    product_name=item.product_name,
                    product_barcode=item.product_barcode,
                    mxik_code=item.mxik_code,
                    qty=qty,
                    unit_price=unit,
                    line_total=(unit * qty).quantize(Decimal("0.01")),
                )
            )

        self.db.commit()
        return StockConsumeOut(lines=result_lines)

    def restore(self, actor: StoreActor | int, payload: StockRestoreIn) -> StockRestoreOut:
        actor = self._coerce_actor(actor)
        result_lines: list[StockConsumeLineOut] = []
        reason = (payload.reason or "return").strip() or "return"

        for line in payload.lines:
            item = self.get_item(actor, line.stock_item_id)
            qty = _dec(line.qty)
            item.qty = _dec(item.qty) + qty
            unit = _dec(item.sell_price)
            self.db.add(
                StockAdjustment(
                    tenant_id=actor.tenant_id,
                    branch_id=getattr(actor, "branch_id", 0) or getattr(item, "branch_id", 0) or 0,
                    stock_item_id=item.id,
                    product_id=item.product_id,
                    delta_qty=qty,
                    reason=reason,
                    created_by_actor=actor.actor,
                    created_by_id=actor.employee_id,
                    created_by_name=actor.name,
                )
            )
            result_lines.append(
                StockConsumeLineOut(
                    stock_item_id=item.id,
                    product_id=item.product_id,
                    product_name=item.product_name,
                    product_barcode=item.product_barcode,
                    mxik_code=item.mxik_code,
                    qty=qty,
                    unit_price=unit,
                    line_total=(unit * qty).quantize(Decimal("0.01")),
                )
            )

        self.db.commit()
        return StockRestoreOut(lines=result_lines)

    def adjust(self, actor: StoreActor, item_id: int, payload: StockAdjustIn) -> StockItemOut:
        item = self.get_item(actor, item_id)
        delta = _dec(payload.delta_qty)
        if delta == 0:
            raise HTTPException(status_code=400, detail="delta_qty 0 bo‘lmasin")
        new_qty = _dec(item.qty) + delta
        if new_qty < 0:
            raise HTTPException(status_code=400, detail="Qoldiq manfiy bo‘lolmaydi")
        item.qty = new_qty
        self.db.add(
            StockAdjustment(
                tenant_id=actor.tenant_id,
                branch_id=getattr(actor, "branch_id", 0) or getattr(item, "branch_id", 0) or 0,
                stock_item_id=item.id,
                product_id=item.product_id,
                delta_qty=delta,
                reason=(payload.reason or "").strip() or None,
                created_by_actor=actor.actor,
                created_by_id=actor.employee_id,
                created_by_name=actor.name,
            )
        )
        self.db.commit()
        self.db.refresh(item)
        return self._to_out(item)

    def create_receipt(self, actor: StoreActor, payload: ReceiptCreate) -> ReceiptOut:
        self._claim_legacy(actor)
        supplier_id: int | None = None
        supplier_name: str | None = None
        if payload.supplier_id is not None:
            from suppliers.models import Supplier

            supplier = self.db.scalar(
                select(Supplier).where(
                    Supplier.id == payload.supplier_id,
                    Supplier.tenant_id == actor.tenant_id,
                )
            )
            if not supplier:
                raise HTTPException(status_code=404, detail="Yetkazib beruvchi topilmadi")
            if not supplier.is_active:
                raise HTTPException(status_code=400, detail="Yetkazib beruvchi faol emas")
            supplier_id = supplier.id
            supplier_name = supplier.name

        receipt = StockReceipt(
            tenant_id=actor.tenant_id,
            branch_id=actor.branch_id,
            supplier_id=supplier_id,
            supplier_name=supplier_name,
            note=(payload.note or "").strip() or None,
            created_by_actor=actor.actor,
            created_by_id=actor.employee_id,
            created_by_name=actor.name,
        )
        self.db.add(receipt)
        self.db.flush()

        for line in payload.lines:
            item = self.db.scalar(
                select(StockItem).where(
                    StockItem.tenant_id == actor.tenant_id,
                    StockItem.branch_id == actor.branch_id,
                    StockItem.product_id == line.product_id,
                )
            )
            if not item:
                product = fetch_product(line.product_id, actor.authorization)
                sell = (
                    _dec(line.sell_price)
                    if line.sell_price is not None
                    else Decimal("0")
                )
                item = StockItem(
                    tenant_id=actor.tenant_id,
                    branch_id=actor.branch_id,
                    product_id=int(product["id"]),
                    product_name=str(product.get("name") or ""),
                    product_barcode=product.get("barcode"),
                    mxik_code=product.get("mxik_code"),
                    image_url=extract_primary_image(product),
                    qty=Decimal("0"),
                    min_qty=Decimal("0"),
                    sell_price=sell,
                    buy_price=_dec(line.buy_price) if line.buy_price is not None else None,
                    is_active=True,
                )
                self.db.add(item)
                self.db.flush()

            qty = _dec(line.qty)
            item.qty = _dec(item.qty) + qty
            if line.buy_price is not None:
                item.buy_price = _dec(line.buy_price)
            if line.sell_price is not None:
                item.sell_price = _dec(line.sell_price)

            self.db.add(
                StockReceiptLine(
                    receipt_id=receipt.id,
                    stock_item_id=item.id,
                    product_id=item.product_id,
                    product_name=item.product_name,
                    qty=qty,
                    buy_price=_dec(line.buy_price) if line.buy_price is not None else None,
                    sell_price=_dec(line.sell_price) if line.sell_price is not None else None,
                )
            )

        self.db.commit()
        return self.get_receipt(actor, receipt.id)

    def get_receipt(self, actor: StoreActor, receipt_id: int) -> ReceiptOut:
        self._claim_legacy(actor)
        branch_id = getattr(actor, "branch_id", 0) or 0
        filters = [
            StockReceipt.id == receipt_id,
            StockReceipt.tenant_id == actor.tenant_id,
        ]
        if branch_id:
            filters.append(StockReceipt.branch_id == branch_id)
        receipt = self.db.scalar(
            select(StockReceipt)
            .options(selectinload(StockReceipt.lines))
            .where(*filters)
        )
        if not receipt:
            raise HTTPException(status_code=404, detail="Kirim topilmadi")
        return ReceiptOut.model_validate(receipt)

    def list_receipts(self, actor: StoreActor, *, limit: int = 50) -> list[ReceiptOut]:
        self._claim_legacy(actor)
        limit = min(100, max(1, limit))
        branch_id = getattr(actor, "branch_id", 0) or 0
        filters = [StockReceipt.tenant_id == actor.tenant_id]
        if branch_id:
            filters.append(StockReceipt.branch_id == branch_id)
        rows = list(
            self.db.scalars(
                select(StockReceipt)
                .options(selectinload(StockReceipt.lines))
                .where(*filters)
                .order_by(StockReceipt.id.desc())
                .limit(limit)
            ).all()
        )
        return [ReceiptOut.model_validate(r) for r in rows]
