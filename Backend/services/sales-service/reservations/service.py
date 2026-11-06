from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from credit.service import CreditService
from reservations.deps import StoreActor
from reservations.models import Reservation, ReservationLine, ReservationSettings
from reservations.schemas import (
    ReservationAssignCourierIn,
    ReservationConfirmIn,
    ReservationCreate,
    ReservationFulfillIn,
    ReservationLineIn,
    ReservationLineOut,
    ReservationOut,
    ReservationPageOut,
    ReservationSettingsOut,
    ReservationSettingsUpdate,
    ReservationUpdate,
)
from sales.inventory_client import consume_stock, restore_stock
from sales.models import Sale, SaleLine
from shifts.service import ShiftService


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


class ReservationService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_or_create_settings(self, tenant_id: int) -> ReservationSettings:
        row = self.db.scalar(
            select(ReservationSettings).where(ReservationSettings.tenant_id == tenant_id)
        )
        if row:
            return row
        row = ReservationSettings(
            tenant_id=tenant_id,
            is_active=True,
            default_hold_hours=48,
            deposit_percent=Decimal("0"),
            require_customer=True,
            require_deposit=False,
            auto_hold_stock=True,
        )
        self.db.add(row)
        self.db.flush()
        return row

    def settings_out(self, tenant_id: int) -> ReservationSettingsOut:
        return ReservationSettingsOut.model_validate(self.get_or_create_settings(tenant_id))

    def update_settings(
        self, actor: StoreActor, payload: ReservationSettingsUpdate
    ) -> ReservationSettingsOut:
        row = self.get_or_create_settings(actor.tenant_id)
        data = payload.model_dump(exclude_unset=True)
        for key, value in data.items():
            if value is None:
                continue
            if key == "deposit_percent":
                setattr(row, key, _dec(value))
            else:
                setattr(row, key, value)
        self.db.commit()
        self.db.refresh(row)
        return ReservationSettingsOut.model_validate(row)

    def _to_out(self, row: Reservation, *, with_lines: bool = True) -> ReservationOut:
        lines = list(row.lines or [])
        subtotal = _dec(row.subtotal)
        deposit = _dec(row.deposit_amount)
        remaining = max(Decimal("0"), (subtotal - deposit)).quantize(Decimal("0.01"))
        return ReservationOut(
            id=row.id,
            tenant_id=row.tenant_id,
            status=row.status,
            customer_id=row.customer_id,
            customer_name=row.customer_name,
            customer_phone=row.customer_phone,
            subtotal=subtotal,
            deposit_amount=deposit,
            deposit_method=row.deposit_method,
            remaining_amount=remaining,
            hold_until=row.hold_until,
            stock_held=row.stock_held,
            sale_id=row.sale_id,
            supplier_id=row.supplier_id,
            supplier_name=row.supplier_name,
            supplier_phone=row.supplier_phone,
            courier_assigned_at=row.courier_assigned_at,
            note=row.note,
            lines_count=len(lines),
            created_by_actor=row.created_by_actor,
            created_by_id=row.created_by_id,
            created_by_name=row.created_by_name,
            created_at=row.created_at,
            updated_at=row.updated_at,
            confirmed_at=row.confirmed_at,
            fulfilled_at=row.fulfilled_at,
            lines=[ReservationLineOut.model_validate(l) for l in lines] if with_lines else [],
        )

    def _get(self, tenant_id: int, reservation_id: int) -> Reservation:
        row = self.db.scalar(
            select(Reservation)
            .options(selectinload(Reservation.lines))
            .where(Reservation.id == reservation_id, Reservation.tenant_id == tenant_id)
        )
        if not row:
            raise HTTPException(status_code=404, detail="Bron topilmadi")
        return row

    def _resolve_customer(
        self,
        actor: StoreActor,
        *,
        customer_id: int | None,
        customer_name: str | None,
        customer_phone: str | None,
        require: bool,
    ) -> tuple[int | None, str | None, str | None]:
        if customer_id:
            c = CreditService(self.db).get_customer_model(actor.tenant_id, customer_id)
            if not c.is_active:
                raise HTTPException(status_code=400, detail="Mijoz faol emas")
            return c.id, c.name, c.phone
        name = (customer_name or "").strip() or None
        phone = (customer_phone or "").strip() or None
        if require and not name:
            raise HTTPException(status_code=400, detail="Mijoz majburiy (sozlamalarda)")
        return None, name, phone

    def _build_lines(
        self, _actor: StoreActor, lines_in: list[ReservationLineIn]
    ) -> tuple[list[ReservationLine], Decimal]:
        if not lines_in:
            raise HTTPException(status_code=400, detail="Kamida 1 ta qator kerak")
        seen: set[int] = set()
        result: list[ReservationLine] = []
        subtotal = Decimal("0")
        for raw in lines_in:
            sid = int(raw.stock_item_id)
            if sid in seen:
                raise HTTPException(status_code=400, detail="Mahsulot takrorlangan")
            seen.add(sid)
            name = (raw.product_name or "").strip()
            if not name:
                raise HTTPException(status_code=400, detail="Mahsulot nomi majburiy")
            qty = _dec(raw.qty)
            unit = _dec(raw.unit_price).quantize(Decimal("0.01"))
            line_total = (unit * qty).quantize(Decimal("0.01"))
            subtotal += line_total
            result.append(
                ReservationLine(
                    stock_item_id=sid,
                    product_id=int(raw.product_id or 0),
                    product_name=name,
                    product_barcode=(raw.product_barcode or None),
                    qty=qty,
                    unit_price=unit,
                    line_total=line_total,
                )
            )
        return result, subtotal.quantize(Decimal("0.01"))

    def _suggested_deposit(self, settings: ReservationSettings, subtotal: Decimal) -> Decimal:
        pct = _dec(settings.deposit_percent)
        if pct <= 0:
            return Decimal("0")
        return (subtotal * pct / Decimal("100")).quantize(Decimal("0.01"))

    def _hold_stock(self, actor: StoreActor, row: Reservation) -> None:
        if row.stock_held or not row.lines:
            return
        consume_stock(
            actor.authorization,
            [
                {"stock_item_id": ln.stock_item_id, "qty": str(ln.qty)}
                for ln in row.lines
            ],
            reason=f"reservation:hold:{row.id}",
            branch_id=getattr(actor, "branch_id", None),
        )
        row.stock_held = True

    def _release_stock(self, actor: StoreActor, row: Reservation) -> None:
        if not row.stock_held or not row.lines:
            return
        restore_stock(
            actor.authorization,
            [
                {"stock_item_id": ln.stock_item_id, "qty": str(ln.qty)}
                for ln in row.lines
            ],
            reason=f"reservation:release:{row.id}",
            branch_id=getattr(actor, "branch_id", None),
        )
        row.stock_held = False

    def list_reservations(
        self,
        actor: StoreActor,
        *,
        page: int = 1,
        page_size: int = 25,
        status: str | None = None,
        q: str | None = None,
    ) -> ReservationPageOut:
        self._auto_expire(actor)
        filters = [Reservation.tenant_id == actor.tenant_id]
        if status:
            filters.append(Reservation.status == status)
        term = (q or "").strip()
        if term:
            filters.append(
                or_(
                    Reservation.customer_name.ilike(f"%{term}%"),
                    Reservation.customer_phone.ilike(f"%{term}%"),
                    Reservation.note.ilike(f"%{term}%"),
                )
            )

        total = int(
            self.db.scalar(select(func.count()).select_from(Reservation).where(*filters)) or 0
        )
        page, page_size, pages = _page_meta(total, page, page_size)
        rows = list(
            self.db.scalars(
                select(Reservation)
                .options(selectinload(Reservation.lines))
                .where(*filters)
                .order_by(Reservation.id.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        held = int(
            self.db.scalar(
                select(func.count()).select_from(Reservation).where(
                    Reservation.tenant_id == actor.tenant_id,
                    Reservation.status == "held",
                )
            )
            or 0
        )
        draft = int(
            self.db.scalar(
                select(func.count()).select_from(Reservation).where(
                    Reservation.tenant_id == actor.tenant_id,
                    Reservation.status == "draft",
                )
            )
            or 0
        )
        return ReservationPageOut(
            items=[self._to_out(r, with_lines=False) for r in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
            held_count=held,
            draft_count=draft,
        )

    def get(self, actor: StoreActor, reservation_id: int) -> ReservationOut:
        self._auto_expire(actor, only_id=reservation_id)
        return self._to_out(self._get(actor.tenant_id, reservation_id))

    def create(self, actor: StoreActor, payload: ReservationCreate) -> ReservationOut:
        settings = self.get_or_create_settings(actor.tenant_id)
        if not settings.is_active:
            raise HTTPException(status_code=400, detail="Bron moduli sozlamalarda o‘chirilgan")

        cid, cname, cphone = self._resolve_customer(
            actor,
            customer_id=payload.customer_id,
            customer_name=payload.customer_name,
            customer_phone=payload.customer_phone,
            require=settings.require_customer,
        )
        lines, subtotal = self._build_lines(actor, payload.lines)

        deposit = (
            _dec(payload.deposit_amount)
            if payload.deposit_amount is not None
            else self._suggested_deposit(settings, subtotal)
        )
        if deposit > subtotal:
            raise HTTPException(status_code=400, detail="Zakalat jami summadan katta")
        if settings.require_deposit and deposit <= 0:
            raise HTTPException(status_code=400, detail="Zakalat majburiy (sozlamalarda)")

        dep_method = payload.deposit_method
        if deposit > 0 and (not dep_method or dep_method == "none"):
            dep_method = "cash"
        if deposit <= 0:
            dep_method = None

        row = Reservation(
            tenant_id=actor.tenant_id,
            status="draft",
            customer_id=cid,
            customer_name=cname,
            customer_phone=cphone,
            subtotal=subtotal,
            deposit_amount=deposit.quantize(Decimal("0.01")),
            deposit_method=dep_method,
            note=(payload.note or "").strip() or None,
            stock_held=False,
            created_by_actor=actor.actor,
            created_by_id=actor.employee_id,
            created_by_name=actor.name,
        )
        self.db.add(row)
        self.db.flush()
        for line in lines:
            line.reservation_id = row.id
            self.db.add(line)
        self.db.commit()

        if payload.confirm:
            return self.confirm(actor, row.id, ReservationConfirmIn())
        return self.get(actor, row.id)

    def update(
        self, actor: StoreActor, reservation_id: int, payload: ReservationUpdate
    ) -> ReservationOut:
        row = self._get(actor.tenant_id, reservation_id)
        if row.status != "draft":
            raise HTTPException(status_code=400, detail="Faqat qoralamani tahrirlash mumkin")
        settings = self.get_or_create_settings(actor.tenant_id)
        data = payload.model_dump(exclude_unset=True)

        if any(k in data for k in ("customer_id", "customer_name", "customer_phone")):
            cid, cname, cphone = self._resolve_customer(
                actor,
                customer_id=data.get("customer_id", row.customer_id),
                customer_name=data.get("customer_name", row.customer_name),
                customer_phone=data.get("customer_phone", row.customer_phone),
                require=settings.require_customer,
            )
            row.customer_id = cid
            row.customer_name = cname
            row.customer_phone = cphone

        if "note" in data:
            row.note = (str(data["note"]).strip() if data["note"] else None) or None
        if "deposit_amount" in data and data["deposit_amount"] is not None:
            dep = _dec(data["deposit_amount"])
            if dep > _dec(row.subtotal):
                raise HTTPException(status_code=400, detail="Zakalat jami summadan katta")
            row.deposit_amount = dep
        if "deposit_method" in data:
            row.deposit_method = data["deposit_method"] if _dec(row.deposit_amount) > 0 else None

        if "lines" in data and data["lines"] is not None:
            for old in list(row.lines):
                self.db.delete(old)
            self.db.flush()
            lines_in = [ReservationLineIn.model_validate(x) for x in data["lines"]]
            lines, subtotal = self._build_lines(actor, lines_in)
            row.subtotal = subtotal
            if _dec(row.deposit_amount) > subtotal:
                row.deposit_amount = subtotal
            for line in lines:
                line.reservation_id = row.id
                self.db.add(line)

        self.db.commit()
        return self.get(actor, row.id)

    def confirm(
        self, actor: StoreActor, reservation_id: int, payload: ReservationConfirmIn
    ) -> ReservationOut:
        row = self._get(actor.tenant_id, reservation_id)
        if row.status != "draft":
            raise HTTPException(status_code=400, detail="Faqat qoralamani tasdiqlash mumkin")
        if not row.lines:
            raise HTTPException(status_code=400, detail="Qatorlar bo‘sh")

        settings = self.get_or_create_settings(actor.tenant_id)
        if settings.require_customer and not row.customer_id and not row.customer_name:
            raise HTTPException(status_code=400, detail="Mijoz majburiy")

        if payload.deposit_amount is not None:
            dep = _dec(payload.deposit_amount)
            if dep > _dec(row.subtotal):
                raise HTTPException(status_code=400, detail="Zakalat jami summadan katta")
            row.deposit_amount = dep
        if payload.deposit_method is not None:
            row.deposit_method = (
                payload.deposit_method if _dec(row.deposit_amount) > 0 else None
            )

        if settings.require_deposit and _dec(row.deposit_amount) <= 0:
            raise HTTPException(status_code=400, detail="Zakalat majburiy")

        hours = payload.hold_hours or settings.default_hold_hours
        row.hold_until = datetime.now(timezone.utc) + timedelta(hours=hours)
        row.status = "held"
        row.confirmed_at = datetime.now(timezone.utc)

        if settings.auto_hold_stock:
            self._hold_stock(actor, row)

        self.db.commit()
        return self.get(actor, row.id)

    def cancel(self, actor: StoreActor, reservation_id: int) -> ReservationOut:
        row = self._get(actor.tenant_id, reservation_id)
        if row.status not in ("draft", "held"):
            raise HTTPException(status_code=400, detail="Bu holatda bekor qilib bo‘lmaydi")
        if row.stock_held:
            self._release_stock(actor, row)
        row.status = "cancelled"
        self.db.commit()
        return self.get(actor, row.id)

    def _auto_expire(self, actor: StoreActor, only_id: int | None = None) -> None:
        now = datetime.now(timezone.utc)
        q = select(Reservation).options(selectinload(Reservation.lines)).where(
            Reservation.tenant_id == actor.tenant_id,
            Reservation.status == "held",
            Reservation.hold_until.is_not(None),
            Reservation.hold_until < now,
        )
        if only_id is not None:
            q = q.where(Reservation.id == only_id)
        rows = list(self.db.scalars(q).all())
        for row in rows:
            if row.stock_held:
                try:
                    self._release_stock(actor, row)
                except HTTPException:
                    row.stock_held = False
            row.status = "expired"
        if rows:
            self.db.commit()

    def assign_courier(
        self, actor: StoreActor, reservation_id: int, payload: ReservationAssignCourierIn
    ) -> ReservationOut:
        row = self._get(actor.tenant_id, reservation_id)
        if row.status in ("cancelled", "expired"):
            raise HTTPException(
                status_code=400,
                detail="Bekor qilingan yoki muddati o‘tgan bron/buyurtmaga kuryer biriktirib bo‘lmaydi",
            )
        row.supplier_id = payload.supplier_id
        row.supplier_name = payload.supplier_name.strip()
        row.supplier_phone = (payload.supplier_phone or "").strip() or None
        row.courier_assigned_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(row)
        return self._to_out(row)

    def fulfill(
        self, actor: StoreActor, reservation_id: int, payload: ReservationFulfillIn
    ) -> ReservationOut:
        self._auto_expire(actor, only_id=reservation_id)
        row = self._get(actor.tenant_id, reservation_id)
        if row.status != "held":
            raise HTTPException(status_code=400, detail="Faqat faol bronni yakunlash mumkin")
        if not row.lines:
            raise HTTPException(status_code=400, detail="Qatorlar bo‘sh")

        # Yetkazib beruvchi / kuryer majburiy tekshiruvi!
        if payload.supplier_id:
            row.supplier_id = payload.supplier_id
            if payload.supplier_name:
                row.supplier_name = payload.supplier_name.strip()
            if payload.supplier_phone:
                row.supplier_phone = payload.supplier_phone.strip()
            row.courier_assigned_at = row.courier_assigned_at or datetime.now(timezone.utc)

        if not row.supplier_id or not row.supplier_name:
            raise HTTPException(
                status_code=400,
                detail="Buyurtmani yakunlash uchun majburiy ravishda do‘kon yetkazib beruvchisi (kuryer) biriktirilishi shart!",
            )

        shift = ShiftService(self.db).get_current(actor)
        if not shift:
            raise HTTPException(status_code=400, detail="Ochiq smena yo‘q. Avval smena oching.")

        remaining = max(
            Decimal("0"), (_dec(row.subtotal) - _dec(row.deposit_amount))
        ).quantize(Decimal("0.01"))
        cash = _dec(payload.cash_amount)
        card = _dec(payload.card_amount)
        method = payload.payment_method

        if remaining > 0:
            if method == "cash":
                if cash < remaining:
                    raise HTTPException(status_code=400, detail="Naqd to‘lov yetarli emas")
                card = Decimal("0")
                change = (cash - remaining).quantize(Decimal("0.01"))
                cash_for_sale = remaining
            elif method == "card":
                cash_for_sale = Decimal("0")
                card = remaining
                change = Decimal("0")
            else:
                if cash + card < remaining:
                    raise HTTPException(status_code=400, detail="Aralash to‘lov yetarli emas")
                change = (cash + card - remaining).quantize(Decimal("0.01"))
                cash_for_sale = cash
                card = min(card, remaining)
                if cash_for_sale + card > remaining:
                    cash_for_sale = remaining - card
        else:
            cash_for_sale = Decimal("0")
            card = Decimal("0")
            change = Decimal("0")
            method = "cash"

        # Zakalatni savdo naqd/karta bilan birlashtirish (hisobot uchun)
        dep = _dec(row.deposit_amount)
        dep_method = row.deposit_method or "cash"
        if dep > 0:
            if dep_method == "card":
                card = (card + dep).quantize(Decimal("0.01"))
            elif dep_method == "mixed":
                half = (dep / 2).quantize(Decimal("0.01"))
                cash_for_sale = (cash_for_sale + half).quantize(Decimal("0.01"))
                card = (card + (dep - half)).quantize(Decimal("0.01"))
            else:
                cash_for_sale = (cash_for_sale + dep).quantize(Decimal("0.01"))

        # Ombor: hold qilingan bo‘lsa qayta ayirmaymiz
        if not row.stock_held:
            consume_stock(
                actor.authorization,
                [
                    {"stock_item_id": ln.stock_item_id, "qty": str(ln.qty)}
                    for ln in row.lines
                ],
                reason=f"reservation:fulfill:{row.id}",
                branch_id=getattr(actor, "branch_id", None),
            )

        pay_label = method
        if dep > 0 and remaining > 0:
            sale_method = "mixed" if (cash_for_sale > 0 and card > 0) else (
                "card" if card > 0 and cash_for_sale <= 0 else "cash"
            )
        elif dep > 0 and remaining <= 0:
            sale_method = "card" if dep_method == "card" else "cash"
            if dep_method == "mixed":
                sale_method = "mixed"
        else:
            sale_method = pay_label if remaining > 0 else "cash"

        note = f"Bron #{row.id} yakunlandi | Kuryer: {row.supplier_name}"
        if row.supplier_phone:
            note += f" ({row.supplier_phone})"
        if row.note:
            note = f"{note} | {row.note}"

        sale = Sale(
            tenant_id=actor.tenant_id,
            shift_id=shift.id,
            sold_by_actor=actor.actor,
            sold_by_id=actor.employee_id,
            sold_by_name=actor.name,
            subtotal=_dec(row.subtotal),
            discount=Decimal("0"),
            total=_dec(row.subtotal),
            payment_method=sale_method,
            cash_amount=cash_for_sale.quantize(Decimal("0.01")),
            card_amount=card.quantize(Decimal("0.01")),
            change_amount=change,
            credit_amount=Decimal("0"),
            customer_id=row.customer_id,
            customer_name=row.customer_name,
            note=note,
            status="completed",
        )
        self.db.add(sale)
        self.db.flush()

        for ln in row.lines:
            self.db.add(
                SaleLine(
                    sale_id=sale.id,
                    stock_item_id=ln.stock_item_id,
                    product_id=ln.product_id,
                    product_name=ln.product_name,
                    product_barcode=ln.product_barcode,
                    mxik_code=None,
                    qty=_dec(ln.qty),
                    unit_price=_dec(ln.unit_price),
                    line_total=_dec(ln.line_total),
                )
            )

        row.status = "fulfilled"
        row.sale_id = sale.id
        row.fulfilled_at = datetime.now(timezone.utc)
        row.stock_held = False  # allaqachon «sotilgan»
        self.db.commit()
        return self.get(actor, row.id)

    def render_receipt(self, actor: StoreActor, reservation_id: int):
        row = self._get(actor.tenant_id, reservation_id)
        from ereceipt.service import EreceiptService

        if row.sale_id:
            return EreceiptService(self.db).render_sale(actor, row.sale_id)

        from ereceipt.schemas import PreviewLine, PreviewOut, TicketOut

        settings = EreceiptService(self.db).ensure_settings(actor.tenant_id)
        paper_mm = int(settings.paper_width_mm or 80)
        try:
            from devices.models import DeviceSettings

            dev = self.db.scalar(
                select(DeviceSettings).where(
                    DeviceSettings.tenant_id == actor.tenant_id
                )
            )
            if dev and dev.paper_width_mm:
                paper_mm = int(dev.paper_width_mm)
        except Exception:
            pass

        ticket_items = [
            {
                "name": ln.product_name,
                "qty": str(ln.qty),
                "price": f"{_dec(ln.unit_price):,.0f} so'm",
                "total": f"{_dec(ln.line_total):,.0f} so'm",
            }
            for ln in row.lines
        ]
        subtotal_str = f"{_dec(row.subtotal):,.0f} so'm"
        deposit_str = f"{_dec(row.deposit_amount):,.0f} so'm"
        rem = max(Decimal("0"), _dec(row.subtotal) - _dec(row.deposit_amount))
        remaining_str = f"{rem:,.0f} so'm"

        header_extra: list[str] = []
        if row.supplier_name:
            c_text = f"Kuryer: {row.supplier_name}"
            if row.supplier_phone:
                c_text += f" ({row.supplier_phone})"
            header_extra.append(c_text)

        ticket = TicketOut(
            receipt_no=f"BRON #{row.id}",
            datetime=row.created_at.strftime("%d.%m.%Y %H:%M"),
            cashier_name=row.created_by_name or actor.name,
            customer_line=(
                f"Mijoz: {row.customer_name or '—'}"
                + (f" ({row.customer_phone})" if row.customer_phone else "")
            ),
            header_extra=header_extra,
            items=ticket_items,
            total_formatted=subtotal_str,
            payment_method_label=(
                "Zakalat qabul qilindi" if _dec(row.deposit_amount) > 0 else "Bron"
            ),
            paid_formatted=f"{deposit_str} (Zakalat)",
            change_formatted=f"Qoldiq: {remaining_str}",
            status_text="BRONLANGAN" if row.status == "held" else (
                "YAKUNLANGAN" if row.status == "fulfilled" else "QORALAMA"
            ),
            footer_lines=["Oldindan buyurtma hujjati", "Xaridingiz uchun rahmat!"],
        )

        return PreviewOut(
            paper_width_mm=paper_mm,
            chars_per_line=26 if paper_mm >= 70 else 16,
            line_count=len(ticket_items) + 12,
            approx_height_mm=float(len(ticket_items) * 15 + 80),
            lines=[
                PreviewLine(kind="header", text=f"Bron #{row.id}"),
                PreviewLine(kind="meta", text=f"Mijoz: {row.customer_name or '—'}"),
                PreviewLine(
                    kind="meta", text=f"Yetkazuvchi: {row.supplier_name or '—'}"
                ),
                PreviewLine(kind="total", text=f"Jami: {subtotal_str}"),
            ],
            plain_text=f"Bron #{row.id}\nMijoz: {row.customer_name}\nYetkazuvchi: {row.supplier_name}\nJami: {subtotal_str}",
            sample_context={},
            ticket=ticket,
        )
