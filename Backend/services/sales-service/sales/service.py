from datetime import datetime
from decimal import Decimal
import json

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from returns.models import SaleReturnLine
from sales.deps import StoreActor
from sales.inventory_client import consume_stock, restore_stock
from sales.models import PosCart, PosHeldCart, Sale, SaleLine
from sales.schemas import (
    PosCartPayload,
    PosHeldCartPayload,
    SaleCreate,
    SaleLineOut,
    SaleOut,
    SalePageOut,
)
from shifts.service import ShiftService


def _dec(value: Decimal | float | int | str | None, default: str = "0") -> Decimal:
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


class SaleService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _returned_map(self, sale_ids: list[int]) -> dict[int, Decimal]:
        if not sale_ids:
            return {}
        rows = self.db.execute(
            select(SaleReturnLine.sale_line_id, func.coalesce(func.sum(SaleReturnLine.qty), 0))
            .where(SaleReturnLine.sale_line_id.in_(sale_ids))
            .group_by(SaleReturnLine.sale_line_id)
        ).all()
        return {int(line_id): _dec(qty) for line_id, qty in rows}

    def _to_out(self, sale: Sale, returned_by_line: dict[int, Decimal] | None = None) -> SaleOut:
        if returned_by_line is None:
            line_ids = [ln.id for ln in sale.lines]
            returned_by_line = self._returned_map(line_ids)

        lines_out: list[SaleLineOut] = []
        returned_amount = Decimal("0")
        for ln in sale.lines:
            qty_ret = returned_by_line.get(ln.id, Decimal("0"))
            qty_ret = min(qty_ret, _dec(ln.qty))
            returnable = _dec(ln.qty) - qty_ret
            unit = _dec(ln.unit_price)
            returned_amount += (qty_ret * unit).quantize(Decimal("0.01"))
            lines_out.append(
                SaleLineOut(
                    id=ln.id,
                    stock_item_id=ln.stock_item_id,
                    product_id=ln.product_id,
                    product_name=ln.product_name,
                    product_barcode=ln.product_barcode,
                    mxik_code=ln.mxik_code,
                    qty=ln.qty,
                    unit_price=ln.unit_price,
                    line_total=ln.line_total,
                    qty_returned=qty_ret,
                    qty_returnable=returnable,
                )
            )

        return SaleOut(
            id=sale.id,
            tenant_id=sale.tenant_id,
            branch_id=getattr(sale, "branch_id", 0) or 0,
            shift_id=sale.shift_id,
            sold_by_actor=sale.sold_by_actor,
            sold_by_id=sale.sold_by_id,
            sold_by_name=sale.sold_by_name,
            subtotal=sale.subtotal,
            discount=sale.discount,
            total=sale.total,
            payment_method=sale.payment_method,
            cash_amount=sale.cash_amount,
            card_amount=sale.card_amount,
            change_amount=sale.change_amount,
            credit_amount=_dec(getattr(sale, "credit_amount", 0)),
            customer_id=getattr(sale, "customer_id", None),
            customer_name=getattr(sale, "customer_name", None),
            note=sale.note,
            status=sale.status,
            client_uuid=getattr(sale, "client_uuid", None),
            created_at=sale.created_at,
            returned_amount=returned_amount,
            lines=lines_out,
        )

    def list_sales(
        self,
        tenant_id: int,
        *,
        page: int = 1,
        page_size: int = 50,
        shift_id: int | None = None,
        q: str | None = None,
        status: str | None = None,
        payment_method: str | None = None,
        sold_by_id: int | None = None,
        min_amount: Decimal | None = None,
        max_amount: Decimal | None = None,
        order_by: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        branch_id: int | None = None,
    ) -> SalePageOut:
        filters = [Sale.tenant_id == tenant_id]
        if branch_id:
            filters.append(Sale.branch_id == branch_id)
        if shift_id is not None:
            filters.append(Sale.shift_id == shift_id)
        if status:
            filters.append(Sale.status == status)
        if payment_method:
            filters.append(Sale.payment_method == payment_method)
        if sold_by_id:
            filters.append(Sale.sold_by_id == sold_by_id)
        if min_amount is not None:
            filters.append(Sale.total >= min_amount)
        if max_amount is not None:
            filters.append(Sale.total <= max_amount)
        if date_from is not None:
            filters.append(Sale.created_at >= date_from)
        if date_to is not None:
            filters.append(Sale.created_at <= date_to)

        term = (q or "").strip()
        if term:
            if term.isdigit():
                filters.append(
                    or_(
                        Sale.id == int(term),
                        Sale.sold_by_name.ilike(f"%{term}%"),
                        Sale.customer_name.ilike(f"%{term}%"),
                    )
                )
            else:
                filters.append(
                    or_(
                        Sale.sold_by_name.ilike(f"%{term}%"),
                        Sale.customer_name.ilike(f"%{term}%"),
                        Sale.note.ilike(f"%{term}%"),
                        Sale.lines.any(SaleLine.product_name.ilike(f"%{term}%")),
                        Sale.lines.any(SaleLine.product_barcode.ilike(f"%{term}%")),
                    )
                )

        stats = self.db.execute(
            select(
                func.count(),
                func.coalesce(func.sum(Sale.total), 0),
                func.coalesce(func.sum(Sale.cash_amount), 0),
                func.coalesce(func.sum(Sale.card_amount), 0),
            ).select_from(Sale).where(*filters)
        ).one()
        total = int(stats[0] or 0)
        total_amount = Decimal(str(stats[1] or 0))
        cash_total = Decimal(str(stats[2] or 0))
        card_total = Decimal(str(stats[3] or 0))

        page, page_size, pages = _page_meta(total, page, page_size)

        sort_col = Sale.id.desc()
        if order_by == "date_asc":
            sort_col = Sale.id.asc()
        elif order_by == "total_desc":
            sort_col = Sale.total.desc()
        elif order_by == "total_asc":
            sort_col = Sale.total.asc()

        rows = list(
            self.db.scalars(
                select(Sale)
                .options(selectinload(Sale.lines))
                .where(*filters)
                .order_by(sort_col)
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).unique().all()
        )
        all_line_ids = [ln.id for s in rows for ln in s.lines]
        returned_map = self._returned_map(all_line_ids)
        return SalePageOut(
            items=[self._to_out(s, returned_map) for s in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
            total_amount=total_amount,
            cash_total=cash_total,
            card_total=card_total,
        )

    def get_sale(self, tenant_id: int, sale_id: int) -> SaleOut:
        sale = self.db.scalar(
            select(Sale)
            .options(selectinload(Sale.lines))
            .where(Sale.id == sale_id, Sale.tenant_id == tenant_id)
        )
        if not sale:
            raise HTTPException(status_code=404, detail="Savdo topilmadi")
        return self._to_out(sale)

    def create_sale(self, actor: StoreActor, payload: SaleCreate) -> SaleOut:
        client_uuid = (payload.client_uuid or "").strip() or None
        if client_uuid:
            existing = self.db.scalar(
                select(Sale)
                .options(selectinload(Sale.lines))
                .where(
                    Sale.tenant_id == actor.tenant_id,
                    Sale.client_uuid == client_uuid,
                )
            )
            if existing:
                return self._to_out(existing)

        shift = ShiftService(self.db).get_current(actor)
        if not shift:
            raise HTTPException(
                status_code=400,
                detail="Ochiq smena yo‘q. Avval smena oching.",
            )

        from credit.service import CreditService
        from loyalty.service import LoyaltyService

        method = payload.payment_method
        redeem_points = _dec(payload.redeem_points)
        customer_id: int | None = None
        customer_name: str | None = None
        loyalty_customer = None

        if payload.customer_id:
            if method == "credit":
                if "02" not in actor.modules:
                    raise HTTPException(
                        status_code=403,
                        detail="Nasiya uchun «Qarz daftari» moduli kerak",
                    )
            elif "08" not in actor.modules:
                raise HTTPException(
                    status_code=403,
                    detail="Mijoz biriktirish uchun «Sodiqlik» moduli kerak",
                )
            loyalty_customer = CreditService(self.db).get_customer_model(
                actor.tenant_id, payload.customer_id
            )
            if not loyalty_customer.is_active:
                raise HTTPException(status_code=400, detail="Mijoz faol emas")
            customer_id = loyalty_customer.id
            customer_name = loyalty_customer.name

        if redeem_points > 0:
            if "08" not in actor.modules:
                raise HTTPException(
                    status_code=403,
                    detail="Ball yechish uchun «Sodiqlik» moduli kerak",
                )
            if not customer_id or loyalty_customer is None:
                raise HTTPException(status_code=400, detail="Ball yechish uchun mijoz tanlang")
            bal = _dec(getattr(loyalty_customer, "loyalty_points", 0))
            if redeem_points > bal:
                raise HTTPException(
                    status_code=400,
                    detail=f"Ball yetarli emas (mavjud: {bal})",
                )

        consume_payload = [
            {"stock_item_id": line.stock_item_id, "qty": str(line.qty)}
            for line in payload.lines
        ]
        consumed = consume_stock(
            actor.authorization,
            consume_payload,
            reason=f"sale:shift:{shift.id}",
            branch_id=actor.branch_id,
        )
        consumed_lines = list(consumed.get("lines") or [])
        if len(consumed_lines) != len(payload.lines):
            raise HTTPException(status_code=502, detail="Omor javobi noto‘g‘ri")

        subtotal = sum((_dec(x.get("line_total")) for x in consumed_lines), Decimal("0"))
        discount = _dec(payload.discount)
        if redeem_points > 0:
            redeem_discount, _ = LoyaltyService(self.db).calc_redeem_discount(
                actor.tenant_id, redeem_points
            )
            discount = (discount + redeem_discount).quantize(Decimal("0.01"))
        if discount > subtotal:
            raise HTTPException(status_code=400, detail="Chegirma jami summadan katta")
        total = (subtotal - discount).quantize(Decimal("0.01"))

        cash = _dec(payload.cash_amount)
        card = _dec(payload.card_amount)
        credit_amount = Decimal("0")

        if method == "cash":
            if cash < total:
                raise HTTPException(status_code=400, detail="Naqd to‘lov yetarli emas")
            card = Decimal("0")
            change = (cash - total).quantize(Decimal("0.01"))
        elif method == "card":
            cash = Decimal("0")
            card = total
            change = Decimal("0")
        elif method == "mixed":
            paid = cash + card
            if paid < total:
                raise HTTPException(status_code=400, detail="Aralash to‘lov yetarli emas")
            change = (paid - total).quantize(Decimal("0.01"))
        else:
            # credit / nasiya
            if "02" not in actor.modules:
                raise HTTPException(
                    status_code=403,
                    detail="Nasiya uchun «Qarz daftari» moduli kerak",
                )
            if not customer_id:
                raise HTTPException(status_code=400, detail="Nasiya uchun mijoz tanlang")
            paid_now = cash + card
            if paid_now > total:
                raise HTTPException(
                    status_code=400,
                    detail="Oldindan to‘lov jami summadan katta bo‘lmasin",
                )
            credit_amount = (total - paid_now).quantize(Decimal("0.01"))
            if credit_amount <= 0:
                raise HTTPException(
                    status_code=400,
                    detail="Nasiya summasi 0 dan katta bo‘lsin (qisman to‘lov qoldiring)",
                )
            change = Decimal("0")

        sale = Sale(
            tenant_id=actor.tenant_id,
            branch_id=actor.branch_id,
            shift_id=shift.id,
            sold_by_actor=actor.actor,
            sold_by_id=actor.employee_id,
            sold_by_name=actor.name,
            subtotal=subtotal.quantize(Decimal("0.01")),
            discount=discount.quantize(Decimal("0.01")),
            total=total,
            payment_method=method,
            cash_amount=cash.quantize(Decimal("0.01")),
            card_amount=card.quantize(Decimal("0.01")),
            change_amount=change,
            credit_amount=credit_amount,
            customer_id=customer_id,
            customer_name=customer_name,
            note=(payload.note or "").strip() or None,
            status="completed",
            client_uuid=client_uuid,
        )
        self.db.add(sale)
        self.db.flush()

        for row in consumed_lines:
            self.db.add(
                SaleLine(
                    sale_id=sale.id,
                    stock_item_id=int(row["stock_item_id"]),
                    product_id=int(row["product_id"]),
                    product_name=str(row.get("product_name") or ""),
                    product_barcode=row.get("product_barcode"),
                    mxik_code=row.get("mxik_code"),
                    qty=_dec(row.get("qty")),
                    unit_price=_dec(row.get("unit_price")),
                    line_total=_dec(row.get("line_total")),
                )
            )

        if credit_amount > 0 and customer_id is not None:
            CreditService(self.db).add_charge(
                actor,
                customer_id=customer_id,
                amount=credit_amount,
                sale_id=sale.id,
                shift_id=shift.id,
            )

        if customer_id is not None and "08" in actor.modules:
            paid_for_earn = (cash + card).quantize(Decimal("0.01"))
            if method == "cash":
                paid_for_earn = total
            elif method == "card":
                paid_for_earn = total
            LoyaltyService(self.db).apply_on_sale(
                actor,
                customer_id=customer_id,
                sale_id=sale.id,
                paid_amount=paid_for_earn,
                redeem_points=redeem_points,
            )

        if discount > 0:
            from audit.service import AuditService

            AuditService(self.db).log(
                tenant_id=actor.tenant_id,
                action="sale_discount",
                entity_type="sale",
                entity_id=sale.id,
                amount=discount,
                summary=f"Chegirma savdo #{sale.id}: {discount} so‘m",
                detail=f"Jami {total}, kassir {actor.name}",
                created_by_actor=actor.actor,
                created_by_id=actor.employee_id,
                created_by_name=actor.name,
            )

        self.db.commit()
        try:
            self.clear_pos_cart(actor)
        except Exception:
            pass
        return self.get_sale(actor.tenant_id, sale.id)

    def cancel_sale(self, actor: StoreActor, sale_id: int, reason: str) -> SaleOut:
        if "14" not in actor.modules:
            raise HTTPException(
                status_code=403,
                detail="Bekor qilish uchun «Audit» moduli kerak",
            )
        sale = self.db.scalar(
            select(Sale)
            .options(selectinload(Sale.lines))
            .where(Sale.id == sale_id, Sale.tenant_id == actor.tenant_id)
        )
        if not sale:
            raise HTTPException(status_code=404, detail="Savdo topilmadi")
        if sale.status == "cancelled":
            raise HTTPException(status_code=400, detail="Savdo allaqachon bekor qilingan")
        if sale.status in ("returned", "partially_returned"):
            raise HTTPException(
                status_code=400,
                detail="Qaytarilgan savdoni bekor qilib bo‘lmaydi",
            )

        reason = reason.strip()
        if len(reason) < 3:
            raise HTTPException(status_code=400, detail="Bekor sababi kamida 3 belgi")

        out = self._to_out(sale)
        if any(_dec(ln.qty_returned) > 0 for ln in out.lines):
            raise HTTPException(
                status_code=400,
                detail="Qisman qaytarilgan savdoni bekor qilib bo‘lmaydi",
            )

        restore_lines = [
            {"stock_item_id": ln.stock_item_id, "qty": str(ln.qty)} for ln in sale.lines
        ]
        if restore_lines:
            restore_stock(
                actor.authorization,
                restore_lines,
                reason=f"cancel:sale:{sale.id}",
                branch_id=getattr(actor, "branch_id", None),
            )

        customer_id = getattr(sale, "customer_id", None)
        if customer_id and "08" in actor.modules:
            from loyalty.service import LoyaltyService

            LoyaltyService(self.db).reverse_on_cancel(
                actor, sale_id=sale.id, customer_id=int(customer_id)
            )

        credit_amt = _dec(getattr(sale, "credit_amount", 0))
        if customer_id and credit_amt > 0:
            from credit.models import CreditEntry

            charged = _dec(
                self.db.scalar(
                    select(func.coalesce(func.sum(CreditEntry.amount), 0)).where(
                        CreditEntry.tenant_id == actor.tenant_id,
                        CreditEntry.sale_id == sale.id,
                        CreditEntry.entry_type == "charge",
                    )
                )
            )
            already_cut = _dec(
                self.db.scalar(
                    select(func.coalesce(func.sum(-CreditEntry.amount), 0)).where(
                        CreditEntry.tenant_id == actor.tenant_id,
                        CreditEntry.sale_id == sale.id,
                        CreditEntry.entry_type.in_(["return", "adjustment"]),
                    )
                )
            )
            remaining = max(Decimal("0"), charged - already_cut)
            if remaining > 0:
                self.db.add(
                    CreditEntry(
                        tenant_id=actor.tenant_id,
                        customer_id=int(customer_id),
                        entry_type="adjustment",
                        amount=(-remaining).quantize(Decimal("0.01")),
                        sale_id=sale.id,
                        shift_id=sale.shift_id,
                        note=f"Bekor savdo #{sale.id}",
                        created_by_actor=actor.actor,
                        created_by_id=actor.employee_id,
                        created_by_name=actor.name,
                    )
                )

        sale.status = "cancelled"
        sale.note = ((sale.note or "") + f" | Bekor: {reason}").strip(" |")

        from audit.service import AuditService

        AuditService(self.db).log(
            tenant_id=actor.tenant_id,
            action="sale_cancel",
            entity_type="sale",
            entity_id=sale.id,
            amount=_dec(sale.total),
            summary=f"Savdo #{sale.id} bekor qilindi",
            detail=reason,
            created_by_actor=actor.actor,
            created_by_id=actor.employee_id,
            created_by_name=actor.name,
        )

        self.db.commit()
        try:
            self.clear_pos_cart(actor)
        except Exception:
            pass
        return self.get_sale(actor.tenant_id, sale.id)

    def refresh_sale_status(self, sale: Sale) -> None:
        out = self._to_out(sale)
        fully = all(ln.qty_returnable <= 0 for ln in out.lines) and len(out.lines) > 0
        partial = out.returned_amount > 0 and not fully
        if fully:
            sale.status = "returned"
        elif partial:
            sale.status = "partially_returned"
        else:
            sale.status = "completed"

    def shift_cash_total(self, tenant_id: int, shift_id: int) -> Decimal:
        sales_cash = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(Sale.cash_amount), 0)).where(
                    Sale.tenant_id == tenant_id,
                    Sale.shift_id == shift_id,
                    Sale.status != "cancelled",
                )
            )
        )
        from returns.models import SaleReturn

        returns_cash = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(SaleReturn.refund_amount), 0)).where(
                    SaleReturn.tenant_id == tenant_id,
                    SaleReturn.shift_id == shift_id,
                    SaleReturn.refund_method == "cash",
                )
            )
        )
        from credit.service import CreditService

        credit_payments_cash = CreditService(self.db).shift_cash_from_payments(
            tenant_id, shift_id
        )
        return (sales_cash - returns_cash + credit_payments_cash).quantize(Decimal("0.01"))

    def _cart_user_key(self, actor: StoreActor) -> str:
        if actor.employee_id:
            return f"emp_{actor.employee_id}"
        return f"owner_{actor.actor}"

    def get_pos_cart(self, actor: StoreActor) -> PosCartPayload:
        ukey = self._cart_user_key(actor)
        row = self.db.scalar(
            select(PosCart).where(
                PosCart.tenant_id == actor.tenant_id,
                PosCart.branch_id == actor.branch_id,
                PosCart.user_id == ukey,
            )
        )
        if not row or not row.data:
            return PosCartPayload()
        try:
            parsed = json.loads(row.data)
            return PosCartPayload.model_validate(parsed)
        except Exception:
            return PosCartPayload()

    def save_pos_cart(self, actor: StoreActor, payload: PosCartPayload) -> PosCartPayload:
        ukey = self._cart_user_key(actor)
        row = self.db.scalar(
            select(PosCart).where(
                PosCart.tenant_id == actor.tenant_id,
                PosCart.branch_id == actor.branch_id,
                PosCart.user_id == ukey,
            )
        )
        data_json = json.dumps(payload.model_dump(mode="json"), ensure_ascii=False)
        if not row:
            row = PosCart(
                tenant_id=actor.tenant_id,
                branch_id=actor.branch_id,
                user_id=ukey,
                data=data_json,
            )
            self.db.add(row)
        else:
            row.data = data_json
        self.db.commit()
        return payload

    def clear_pos_cart(self, actor: StoreActor) -> dict:
        ukey = self._cart_user_key(actor)
        row = self.db.scalar(
            select(PosCart).where(
                PosCart.tenant_id == actor.tenant_id,
                PosCart.branch_id == actor.branch_id,
                PosCart.user_id == ukey,
            )
        )
        if row:
            self.db.delete(row)
            self.db.commit()
        return {"status": "ok"}

    def list_held_carts(self, actor: StoreActor) -> list[PosHeldCartPayload]:
        stmt = (
            select(PosHeldCart)
            .where(
                PosHeldCart.tenant_id == actor.tenant_id,
                PosHeldCart.branch_id == actor.branch_id,
            )
            .order_by(PosHeldCart.created_at.desc())
        )
        rows = self.db.scalars(stmt).all()
        results: list[PosHeldCartPayload] = []
        for r in rows:
            try:
                parsed = json.loads(r.data)
                results.append(PosHeldCartPayload.model_validate(parsed))
            except Exception:
                continue
        return results

    def save_held_cart(
        self, actor: StoreActor, payload: PosHeldCartPayload
    ) -> PosHeldCartPayload:
        ukey = self._cart_user_key(actor)
        row = self.db.scalar(
            select(PosHeldCart).where(
                PosHeldCart.tenant_id == actor.tenant_id,
                PosHeldCart.branch_id == actor.branch_id,
                PosHeldCart.held_id == payload.id,
            )
        )
        data_json = json.dumps(payload.model_dump(mode="json"), ensure_ascii=False)
        cust_name = None
        if payload.customer and isinstance(payload.customer, dict):
            cust_name = payload.customer.get("name")

        if not row:
            row = PosHeldCart(
                held_id=payload.id,
                tenant_id=actor.tenant_id,
                branch_id=actor.branch_id,
                user_id=ukey,
                held_at=payload.heldAt or "",
                date=payload.date or "",
                customer_name=cust_name,
                total=Decimal(str(payload.total or 0)),
                total_qty=Decimal(str(payload.totalQty or 0)),
                data=data_json,
            )
            self.db.add(row)
        else:
            row.held_at = payload.heldAt or row.held_at
            row.date = payload.date or row.date
            row.customer_name = cust_name
            row.total = Decimal(str(payload.total or 0))
            row.total_qty = Decimal(str(payload.totalQty or 0))
            row.data = data_json

        self.db.commit()
        return payload

    def delete_held_cart(self, actor: StoreActor, held_id: str) -> dict:
        row = self.db.scalar(
            select(PosHeldCart).where(
                PosHeldCart.tenant_id == actor.tenant_id,
                PosHeldCart.branch_id == actor.branch_id,
                PosHeldCart.held_id == held_id,
            )
        )
        if row:
            self.db.delete(row)
            self.db.commit()
        return {"status": "ok"}

    def clear_held_carts(self, actor: StoreActor) -> dict:
        stmt = select(PosHeldCart).where(
            PosHeldCart.tenant_id == actor.tenant_id,
            PosHeldCart.branch_id == actor.branch_id,
        )
        rows = self.db.scalars(stmt).all()
        for r in rows:
            self.db.delete(r)
        self.db.commit()
        return {"status": "ok"}

