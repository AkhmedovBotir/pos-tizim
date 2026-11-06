from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from credit.deps import StoreActor
from credit.models import CreditEntry, Customer
from credit.schemas import (
    CreditEntryOut,
    CreditPaymentIn,
    CustomerCreate,
    CustomerDetailOut,
    CustomerOut,
    CustomerPageOut,
    CustomerUpdate,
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


class CreditService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _balances(self, tenant_id: int, customer_ids: list[int]) -> dict[int, tuple[Decimal, Decimal, Decimal]]:
        """customer_id -> (balance, total_charged, total_paid_abs)"""
        if not customer_ids:
            return {}
        rows = self.db.execute(
            select(
                CreditEntry.customer_id,
                func.coalesce(func.sum(CreditEntry.amount), 0),
                func.coalesce(
                    func.sum(case((CreditEntry.amount > 0, CreditEntry.amount), else_=0)),
                    0,
                ),
                func.coalesce(
                    func.sum(case((CreditEntry.amount < 0, -CreditEntry.amount), else_=0)),
                    0,
                ),
            )
            .where(
                CreditEntry.tenant_id == tenant_id,
                CreditEntry.customer_id.in_(customer_ids),
            )
            .group_by(CreditEntry.customer_id)
        ).all()
        out: dict[int, tuple[Decimal, Decimal, Decimal]] = {}
        for cid, bal, charged, paid in rows:
            out[int(cid)] = (_dec(bal), _dec(charged), _dec(paid))
        return out

    def _to_customer_out(self, c: Customer, bal: Decimal, charged: Decimal, paid: Decimal) -> CustomerOut:
        return CustomerOut(
            id=c.id,
            tenant_id=c.tenant_id,
            name=c.name,
            phone=c.phone,
            note=c.note,
            is_active=c.is_active,
            balance=bal.quantize(Decimal("0.01")),
            total_charged=charged.quantize(Decimal("0.01")),
            total_paid=paid.quantize(Decimal("0.01")),
            loyalty_points=_dec(getattr(c, "loyalty_points", 0)).quantize(Decimal("0.01")),
            created_at=c.created_at,
            updated_at=c.updated_at,
        )

    def get_customer_model(self, tenant_id: int, customer_id: int) -> Customer:
        row = self.db.scalar(
            select(Customer).where(Customer.id == customer_id, Customer.tenant_id == tenant_id)
        )
        if not row:
            raise HTTPException(status_code=404, detail="Mijoz topilmadi")
        return row

    def get_balance(self, tenant_id: int, customer_id: int) -> Decimal:
        bal = self.db.scalar(
            select(func.coalesce(func.sum(CreditEntry.amount), 0)).where(
                CreditEntry.tenant_id == tenant_id,
                CreditEntry.customer_id == customer_id,
            )
        )
        return _dec(bal)

    def list_customers(
        self,
        tenant_id: int,
        *,
        page: int = 1,
        page_size: int = 50,
        q: str | None = None,
        debt_only: bool = False,
    ) -> CustomerPageOut:
        filters = [Customer.tenant_id == tenant_id]
        term = (q or "").strip()
        if term:
            filters.append(
                or_(
                    Customer.name.ilike(f"%{term}%"),
                    Customer.phone.ilike(f"%{term}%"),
                )
            )

        rows = list(
            self.db.scalars(
                select(Customer).where(*filters).order_by(Customer.name.asc())
            ).all()
        )
        ids = [c.id for c in rows]
        bals = self._balances(tenant_id, ids)

        items_all: list[CustomerOut] = []
        total_debt = Decimal("0")
        debtors = 0
        for c in rows:
            bal, charged, paid = bals.get(c.id, (Decimal("0"), Decimal("0"), Decimal("0")))
            if bal > 0:
                total_debt += bal
                debtors += 1
            if debt_only and bal <= 0:
                continue
            items_all.append(self._to_customer_out(c, bal, charged, paid))

        # qarzdorlar yuqorida
        items_all.sort(key=lambda x: (-float(x.balance), x.name.lower()))
        total = len(items_all)
        page, page_size, pages = _page_meta(total, page, page_size)
        start = (page - 1) * page_size
        page_items = items_all[start : start + page_size]

        return CustomerPageOut(
            items=page_items,
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
            total_debt=total_debt.quantize(Decimal("0.01")),
            debtors_count=debtors,
        )

    def create_customer(self, actor: StoreActor, payload: CustomerCreate) -> CustomerOut:
        name = payload.name.strip()
        if not name:
            raise HTTPException(status_code=400, detail="Ism majburiy")
        phone = (payload.phone or "").strip() or None
        row = Customer(
            tenant_id=actor.tenant_id,
            name=name,
            phone=phone,
            note=(payload.note or "").strip() or None,
            is_active=True,
            loyalty_points=Decimal("0"),
        )
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return self._to_customer_out(row, Decimal("0"), Decimal("0"), Decimal("0"))

    def update_customer(
        self, actor: StoreActor, customer_id: int, payload: CustomerUpdate
    ) -> CustomerOut:
        row = self.get_customer_model(actor.tenant_id, customer_id)
        data = payload.model_dump(exclude_unset=True)
        if "name" in data and data["name"] is not None:
            name = str(data["name"]).strip()
            if not name:
                raise HTTPException(status_code=400, detail="Ism bo‘sh bo‘lmasin")
            row.name = name
        if "phone" in data:
            row.phone = (str(data["phone"]).strip() if data["phone"] else None) or None
        if "note" in data:
            row.note = (str(data["note"]).strip() if data["note"] else None) or None
        if "is_active" in data and data["is_active"] is not None:
            row.is_active = bool(data["is_active"])
        self.db.commit()
        self.db.refresh(row)
        bal, charged, paid = self._balances(actor.tenant_id, [row.id]).get(
            row.id, (Decimal("0"), Decimal("0"), Decimal("0"))
        )
        return self._to_customer_out(row, bal, charged, paid)

    def get_customer_detail(self, tenant_id: int, customer_id: int) -> CustomerDetailOut:
        row = self.get_customer_model(tenant_id, customer_id)
        bal, charged, paid = self._balances(tenant_id, [row.id]).get(
            row.id, (Decimal("0"), Decimal("0"), Decimal("0"))
        )
        entries = list(
            self.db.scalars(
                select(CreditEntry)
                .where(
                    CreditEntry.tenant_id == tenant_id,
                    CreditEntry.customer_id == customer_id,
                )
                .order_by(CreditEntry.id.desc())
                .limit(200)
            ).all()
        )
        return CustomerDetailOut(
            customer=self._to_customer_out(row, bal, charged, paid),
            entries=[
                CreditEntryOut(
                    id=e.id,
                    customer_id=e.customer_id,
                    entry_type=e.entry_type,
                    amount=e.amount,
                    pay_method=e.pay_method,
                    sale_id=e.sale_id,
                    return_id=e.return_id,
                    shift_id=e.shift_id,
                    note=e.note,
                    created_by_name=e.created_by_name,
                    created_at=e.created_at,
                )
                for e in entries
            ],
        )

    def add_charge(
        self,
        actor: StoreActor,
        *,
        customer_id: int,
        amount: Decimal,
        sale_id: int,
        shift_id: int | None,
        note: str | None = None,
    ) -> None:
        amount = _dec(amount)
        if amount <= 0:
            return
        self.get_customer_model(actor.tenant_id, customer_id)
        self.db.add(
            CreditEntry(
                tenant_id=actor.tenant_id,
                customer_id=customer_id,
                entry_type="charge",
                amount=amount.quantize(Decimal("0.01")),
                sale_id=sale_id,
                shift_id=shift_id,
                note=note or f"Nasiya savdo #{sale_id}",
                created_by_actor=actor.actor,
                created_by_id=actor.employee_id,
                created_by_name=actor.name,
            )
        )

    def add_return_credit(
        self,
        actor: StoreActor,
        *,
        customer_id: int,
        amount: Decimal,
        sale_id: int,
        return_id: int,
        shift_id: int | None,
    ) -> None:
        amount = _dec(amount)
        if amount <= 0:
            return
        self.db.add(
            CreditEntry(
                tenant_id=actor.tenant_id,
                customer_id=customer_id,
                entry_type="return",
                amount=(-amount).quantize(Decimal("0.01")),
                sale_id=sale_id,
                return_id=return_id,
                shift_id=shift_id,
                note=f"Qaytarish #{return_id} (savdo #{sale_id})",
                created_by_actor=actor.actor,
                created_by_id=actor.employee_id,
                created_by_name=actor.name,
            )
        )

    def record_payment(
        self, actor: StoreActor, customer_id: int, payload: CreditPaymentIn
    ) -> CustomerDetailOut:
        row = self.get_customer_model(actor.tenant_id, customer_id)
        balance = self.get_balance(actor.tenant_id, customer_id)
        amount = _dec(payload.amount).quantize(Decimal("0.01"))
        if amount <= 0:
            raise HTTPException(status_code=400, detail="To‘lov summasi 0 dan katta bo‘lsin")
        if amount > balance:
            raise HTTPException(
                status_code=400,
                detail=f"To‘lov qarzdan katta (qarz: {balance})",
            )

        shift = ShiftService(self.db).get_current(actor)
        self.db.add(
            CreditEntry(
                tenant_id=actor.tenant_id,
                customer_id=row.id,
                entry_type="payment",
                amount=(-amount),
                pay_method=payload.pay_method,
                shift_id=shift.id if shift else None,
                note=(payload.note or "").strip() or "Qarz to‘lovi",
                created_by_actor=actor.actor,
                created_by_id=actor.employee_id,
                created_by_name=actor.name,
            )
        )
        self.db.commit()
        return self.get_customer_detail(actor.tenant_id, customer_id)

    def shift_cash_from_payments(self, tenant_id: int, shift_id: int) -> Decimal:
        """Smena naqdiga qo‘shiladigan qarz to‘lovlari (faqat cash)."""
        total = self.db.scalar(
            select(func.coalesce(func.sum(-CreditEntry.amount), 0)).where(
                CreditEntry.tenant_id == tenant_id,
                CreditEntry.shift_id == shift_id,
                CreditEntry.entry_type == "payment",
                CreditEntry.pay_method == "cash",
            )
        )
        return _dec(total).quantize(Decimal("0.01"))
