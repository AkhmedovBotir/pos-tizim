from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_UP

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from stock.deps import StoreActor as StockActor
from stock.models import StockItem
from stock.schemas import ReceiptCreate, ReceiptLineIn
from stock.service import StockService
from suppliers.models import Supplier
from supply.deps import StoreActor
from supply.models import SupplyOrder, SupplyOrderLine
from supply.sales_client import fetch_sold_by_product
from supply.schemas import (
    SupplyOrderCreate,
    SupplyOrderLineIn,
    SupplyOrderLineOut,
    SupplyOrderOut,
    SupplyOrderPageOut,
    SupplyOrderUpdate,
    SupplySuggestionOut,
    SupplySuggestionsOut,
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


def _ceil_qty(value: Decimal) -> Decimal:
    if value <= 0:
        return Decimal("0")
    return value.quantize(Decimal("0.001"), rounding=ROUND_UP)


class SupplyService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _line_total(self, lines: list[SupplyOrderLine]) -> Decimal:
        total = Decimal("0")
        for line in lines:
            price = _dec(line.buy_price) if line.buy_price is not None else Decimal("0")
            total += _dec(line.qty) * price
        return total.quantize(Decimal("0.01"))

    def _to_out(self, order: SupplyOrder, *, with_lines: bool = True) -> SupplyOrderOut:
        lines = list(order.lines or [])
        return SupplyOrderOut(
            id=order.id,
            tenant_id=order.tenant_id,
            supplier_id=order.supplier_id,
            supplier_name=order.supplier_name,
            status=order.status,
            note=order.note,
            receipt_id=order.receipt_id,
            lines_count=len(lines),
            lines_total=self._line_total(lines),
            created_by_actor=order.created_by_actor,
            created_by_id=order.created_by_id,
            created_by_name=order.created_by_name,
            created_at=order.created_at,
            updated_at=order.updated_at,
            ordered_at=order.ordered_at,
            received_at=order.received_at,
            lines=[SupplyOrderLineOut.model_validate(l) for l in lines] if with_lines else [],
        )

    def _resolve_supplier(
        self, tenant_id: int, supplier_id: int | None
    ) -> tuple[int | None, str | None]:
        if supplier_id is None:
            return None, None
        supplier = self.db.scalar(
            select(Supplier).where(Supplier.id == supplier_id, Supplier.tenant_id == tenant_id)
        )
        if not supplier:
            raise HTTPException(status_code=404, detail="Yetkazib beruvchi topilmadi")
        if not supplier.is_active:
            raise HTTPException(status_code=400, detail="Yetkazib beruvchi faol emas")
        return supplier.id, supplier.name

    def _build_lines(
        self, tenant_id: int, lines_in: list[SupplyOrderLineIn]
    ) -> list[SupplyOrderLine]:
        if not lines_in:
            raise HTTPException(status_code=400, detail="Kamida 1 ta qator kerak")

        result: list[SupplyOrderLine] = []
        seen: set[int] = set()
        for raw in lines_in:
            product_id = int(raw.product_id)
            if product_id in seen:
                raise HTTPException(
                    status_code=400,
                    detail=f"Mahsulot takrorlangan (product_id={product_id})",
                )
            seen.add(product_id)

            item: StockItem | None = None
            if raw.stock_item_id is not None:
                item = self.db.scalar(
                    select(StockItem).where(
                        StockItem.id == raw.stock_item_id,
                        StockItem.tenant_id == tenant_id,
                    )
                )
                if not item:
                    raise HTTPException(status_code=404, detail="Ombor mahsuloti topilmadi")
                if item.product_id != product_id:
                    raise HTTPException(status_code=400, detail="stock_item va product mos emas")
            else:
                item = self.db.scalar(
                    select(StockItem).where(
                        StockItem.tenant_id == tenant_id,
                        StockItem.product_id == product_id,
                    )
                )

            name = (raw.product_name or "").strip() or (item.product_name if item else "")
            if not name:
                raise HTTPException(status_code=400, detail="Mahsulot nomi majburiy")

            buy = raw.buy_price
            if buy is None and item is not None and item.buy_price is not None:
                buy = _dec(item.buy_price)

            result.append(
                SupplyOrderLine(
                    stock_item_id=item.id if item else None,
                    product_id=product_id,
                    product_name=name,
                    qty=_dec(raw.qty),
                    buy_price=_dec(buy) if buy is not None else None,
                )
            )
        return result

    def suggestions(
        self,
        actor: StoreActor,
        *,
        days: int = 14,
        cover_days: int = 14,
        low_only: bool = False,
    ) -> SupplySuggestionsOut:
        days = min(90, max(1, days))
        cover_days = min(90, max(1, cover_days))
        today = date.today()
        date_from = today - timedelta(days=days - 1)

        sold_map = fetch_sold_by_product(
            actor.authorization, date_from=date_from, date_to=today
        )
        sales_ok = True
        # bo‘sh map — sales ishlamagan yoki savdo yo‘q; farqlash uchun qayta urinmaymiz
        # sales_ok=False faqat HTTP xato bo‘lganda — client bo‘sh qaytarganda True qoldiramiz

        items = list(
            self.db.scalars(
                select(StockItem)
                .where(StockItem.tenant_id == actor.tenant_id, StockItem.is_active.is_(True))
                .order_by(StockItem.product_name.asc())
            ).all()
        )

        days_dec = Decimal(days)
        cover_dec = Decimal(cover_days)
        out: list[SupplySuggestionOut] = []

        for item in items:
            qty = _dec(item.qty)
            min_qty = _dec(item.min_qty)
            sold = sold_map.get(item.product_id, Decimal("0"))
            daily = (sold / days_dec).quantize(Decimal("0.001")) if days_dec > 0 else Decimal("0")
            target_sales = (daily * cover_dec).quantize(Decimal("0.001"))
            target = max(min_qty, target_sales)
            suggested = _ceil_qty(target - qty)

            is_low = qty <= min_qty and min_qty > 0
            needs_sales = suggested > 0 and target_sales > min_qty
            if suggested <= 0 and not is_low:
                continue
            if suggested <= 0 and is_low:
                suggested = _ceil_qty(min_qty - qty) if min_qty > qty else min_qty
                if suggested <= 0:
                    suggested = Decimal("1")

            if low_only and not is_low:
                continue

            if is_low and needs_sales:
                reason = "both"
            elif is_low:
                reason = "low"
            else:
                reason = "sales"

            out.append(
                SupplySuggestionOut(
                    stock_item_id=item.id,
                    product_id=item.product_id,
                    product_name=item.product_name,
                    product_barcode=item.product_barcode,
                    qty=qty,
                    min_qty=min_qty,
                    buy_price=_dec(item.buy_price) if item.buy_price is not None else None,
                    sold_qty=sold,
                    daily_avg=daily,
                    suggested_qty=suggested,
                    reason=reason,
                )
            )

        out.sort(key=lambda x: (0 if x.reason == "both" else 1 if x.reason == "low" else 2, -float(x.suggested_qty)))
        return SupplySuggestionsOut(
            days=days,
            cover_days=cover_days,
            sales_ok=sales_ok,
            items=out,
        )

    def list_orders(
        self,
        tenant_id: int,
        *,
        page: int = 1,
        page_size: int = 25,
        status: str | None = None,
        q: str | None = None,
    ) -> SupplyOrderPageOut:
        filters = [SupplyOrder.tenant_id == tenant_id]
        if status:
            filters.append(SupplyOrder.status == status)
        term = (q or "").strip()
        if term:
            filters.append(
                or_(
                    SupplyOrder.supplier_name.ilike(f"%{term}%"),
                    SupplyOrder.note.ilike(f"%{term}%"),
                )
            )

        total = int(
            self.db.scalar(select(func.count()).select_from(SupplyOrder).where(*filters)) or 0
        )
        page, page_size, pages = _page_meta(total, page, page_size)
        rows = list(
            self.db.scalars(
                select(SupplyOrder)
                .options(selectinload(SupplyOrder.lines))
                .where(*filters)
                .order_by(SupplyOrder.id.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        return SupplyOrderPageOut(
            items=[self._to_out(r, with_lines=False) for r in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    def get(self, tenant_id: int, order_id: int) -> SupplyOrderOut:
        order = self.db.scalar(
            select(SupplyOrder)
            .options(selectinload(SupplyOrder.lines))
            .where(SupplyOrder.id == order_id, SupplyOrder.tenant_id == tenant_id)
        )
        if not order:
            raise HTTPException(status_code=404, detail="Buyurtma topilmadi")
        return self._to_out(order)

    def _get_model(self, tenant_id: int, order_id: int) -> SupplyOrder:
        order = self.db.scalar(
            select(SupplyOrder)
            .options(selectinload(SupplyOrder.lines))
            .where(SupplyOrder.id == order_id, SupplyOrder.tenant_id == tenant_id)
        )
        if not order:
            raise HTTPException(status_code=404, detail="Buyurtma topilmadi")
        return order

    def create(self, actor: StoreActor, payload: SupplyOrderCreate) -> SupplyOrderOut:
        supplier_id, supplier_name = self._resolve_supplier(actor.tenant_id, payload.supplier_id)
        lines = self._build_lines(actor.tenant_id, payload.lines)
        order = SupplyOrder(
            tenant_id=actor.tenant_id,
            supplier_id=supplier_id,
            supplier_name=supplier_name,
            status="draft",
            note=(payload.note or "").strip() or None,
            created_by_actor=actor.actor,
            created_by_id=actor.employee_id,
            created_by_name=actor.name,
        )
        self.db.add(order)
        self.db.flush()
        for line in lines:
            line.order_id = order.id
            self.db.add(line)
        self.db.commit()
        return self.get(actor.tenant_id, order.id)

    def update(
        self, actor: StoreActor, order_id: int, payload: SupplyOrderUpdate
    ) -> SupplyOrderOut:
        order = self._get_model(actor.tenant_id, order_id)
        if order.status != "draft":
            raise HTTPException(status_code=400, detail="Faqat qoralama buyurtmani tahrirlash mumkin")

        data = payload.model_dump(exclude_unset=True)
        if "supplier_id" in data:
            sid, sname = self._resolve_supplier(actor.tenant_id, data["supplier_id"])
            order.supplier_id = sid
            order.supplier_name = sname
        if "note" in data:
            order.note = (str(data["note"]).strip() if data["note"] else None) or None
        if "lines" in data and data["lines"] is not None:
            for old in list(order.lines):
                self.db.delete(old)
            self.db.flush()
            lines_in = [SupplyOrderLineIn.model_validate(x) for x in data["lines"]]
            for line in self._build_lines(actor.tenant_id, lines_in):
                line.order_id = order.id
                self.db.add(line)

        self.db.commit()
        return self.get(actor.tenant_id, order.id)

    def submit(self, actor: StoreActor, order_id: int) -> SupplyOrderOut:
        order = self._get_model(actor.tenant_id, order_id)
        if order.status != "draft":
            raise HTTPException(status_code=400, detail="Faqat qoralamani yuborish mumkin")
        if not order.lines:
            raise HTTPException(status_code=400, detail="Qatorlar bo‘sh")
        if order.supplier_id is None:
            raise HTTPException(status_code=400, detail="Yetkazib beruvchini tanlang")
        order.status = "ordered"
        order.ordered_at = datetime.now(timezone.utc)
        self.db.commit()
        return self.get(actor.tenant_id, order.id)

    def cancel(self, actor: StoreActor, order_id: int) -> SupplyOrderOut:
        order = self._get_model(actor.tenant_id, order_id)
        if order.status not in ("draft", "ordered"):
            raise HTTPException(status_code=400, detail="Bu holatda bekor qilib bo‘lmaydi")
        order.status = "cancelled"
        self.db.commit()
        return self.get(actor.tenant_id, order.id)

    def receive(self, actor: StoreActor, order_id: int) -> SupplyOrderOut:
        order = self._get_model(actor.tenant_id, order_id)
        if order.status != "ordered":
            raise HTTPException(status_code=400, detail="Faqat yuborilgan buyurtmani qabul qilish mumkin")
        if not order.lines:
            raise HTTPException(status_code=400, detail="Qatorlar bo‘sh")

        stock_actor = StockActor(
            tenant_id=actor.tenant_id,
            actor=actor.actor,
            employee_id=actor.employee_id,
            name=actor.name,
            phone=actor.phone,
            modules=actor.modules,
            authorization=actor.authorization,
            branch_id=getattr(actor, "branch_id", 0) or 0,
            branch_is_main=bool(getattr(actor, "branch_is_main", True)),
            multi_branch_enabled=bool(getattr(actor, "multi_branch_enabled", False)),
        )
        note = f"Buyurtma #{order.id}"
        if order.note:
            note = f"{note}: {order.note}"

        receipt = StockService(self.db).create_receipt(
            stock_actor,
            ReceiptCreate(
                note=note,
                supplier_id=order.supplier_id,
                lines=[
                    ReceiptLineIn(
                        product_id=line.product_id,
                        qty=_dec(line.qty),
                        buy_price=_dec(line.buy_price) if line.buy_price is not None else None,
                        sell_price=None,
                    )
                    for line in order.lines
                ],
            ),
        )

        # create_receipt commit qilgan — order ni qayta yuklab yangilaymiz
        order = self._get_model(actor.tenant_id, order_id)
        order.status = "received"
        order.receipt_id = receipt.id
        order.received_at = datetime.now(timezone.utc)
        self.db.commit()
        return self.get(actor.tenant_id, order.id)
