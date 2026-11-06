from decimal import Decimal, ROUND_DOWN

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from credit.deps import StoreActor as CreditActor
from credit.models import Customer
from credit.service import CreditService
from loyalty.deps import StoreActor
from loyalty.models import LoyaltyLedger, LoyaltySettings
from loyalty.schemas import (
    LoyaltyAdjustIn,
    LoyaltyCustomerOut,
    LoyaltyCustomerPageOut,
    LoyaltyLedgerOut,
    LoyaltyProfileOut,
    LoyaltySaleBrief,
    LoyaltySettingsOut,
    LoyaltySettingsUpdate,
)
from sales.models import Sale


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


class LoyaltyService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_or_create_settings(self, tenant_id: int) -> LoyaltySettings:
        row = self.db.scalar(
            select(LoyaltySettings).where(LoyaltySettings.tenant_id == tenant_id)
        )
        if row:
            return row
        row = LoyaltySettings(
            tenant_id=tenant_id,
            is_active=True,
            earn_amount=Decimal("10000"),
            earn_points=Decimal("1"),
            redeem_point_value=Decimal("100"),
            min_redeem_points=Decimal("1"),
        )
        self.db.add(row)
        self.db.flush()
        return row

    def settings_out(self, tenant_id: int) -> LoyaltySettingsOut:
        row = self.get_or_create_settings(tenant_id)
        return LoyaltySettingsOut.model_validate(row)

    def update_settings(
        self, actor: StoreActor, payload: LoyaltySettingsUpdate
    ) -> LoyaltySettingsOut:
        row = self.get_or_create_settings(actor.tenant_id)
        data = payload.model_dump(exclude_unset=True)
        if "is_active" in data and data["is_active"] is not None:
            row.is_active = bool(data["is_active"])
        if "earn_amount" in data and data["earn_amount"] is not None:
            row.earn_amount = _dec(data["earn_amount"])
        if "earn_points" in data and data["earn_points"] is not None:
            row.earn_points = _dec(data["earn_points"])
        if "redeem_point_value" in data and data["redeem_point_value"] is not None:
            row.redeem_point_value = _dec(data["redeem_point_value"])
        if "min_redeem_points" in data and data["min_redeem_points"] is not None:
            row.min_redeem_points = _dec(data["min_redeem_points"])
        self.db.commit()
        self.db.refresh(row)
        return LoyaltySettingsOut.model_validate(row)

    def _add_ledger(
        self,
        *,
        actor: StoreActor | CreditActor,
        customer: Customer,
        entry_type: str,
        points: Decimal,
        sale_id: int | None = None,
        note: str | None = None,
    ) -> None:
        points = _dec(points).quantize(Decimal("0.01"))
        if points == 0:
            return
        current = _dec(getattr(customer, "loyalty_points", 0))
        new_bal = (current + points).quantize(Decimal("0.01"))
        if new_bal < 0:
            raise HTTPException(status_code=400, detail="Ball yetarli emas")
        customer.loyalty_points = new_bal
        self.db.add(
            LoyaltyLedger(
                tenant_id=actor.tenant_id,
                customer_id=customer.id,
                entry_type=entry_type,
                points=points,
                balance_after=new_bal,
                sale_id=sale_id,
                note=note,
                created_by_actor=actor.actor,
                created_by_id=actor.employee_id,
                created_by_name=actor.name,
            )
        )

    def calc_redeem_discount(
        self, tenant_id: int, redeem_points: Decimal
    ) -> tuple[Decimal, LoyaltySettings]:
        settings = self.get_or_create_settings(tenant_id)
        pts = _dec(redeem_points)
        if pts <= 0:
            return Decimal("0"), settings
        if not settings.is_active:
            raise HTTPException(status_code=400, detail="Sodiqlik dasturi o‘chirilgan")
        if pts < _dec(settings.min_redeem_points):
            raise HTTPException(
                status_code=400,
                detail=f"Minimal ball: {settings.min_redeem_points}",
            )
        discount = (pts * _dec(settings.redeem_point_value)).quantize(Decimal("0.01"))
        return discount, settings

    def calc_earn_points(self, settings: LoyaltySettings, paid_amount: Decimal) -> Decimal:
        if not settings.is_active:
            return Decimal("0")
        paid = _dec(paid_amount)
        earn_amount = _dec(settings.earn_amount)
        if earn_amount <= 0 or paid <= 0:
            return Decimal("0")
        units = (paid / earn_amount).to_integral_value(rounding=ROUND_DOWN)
        return (units * _dec(settings.earn_points)).quantize(Decimal("0.01"))

    def apply_on_sale(
        self,
        actor: StoreActor | CreditActor,
        *,
        customer_id: int,
        sale_id: int,
        paid_amount: Decimal,
        redeem_points: Decimal,
    ) -> tuple[Decimal, Decimal]:
        """Ball yechish (allaqachon chegirmaga qo‘llangan) + yig‘ish. (redeemed, earned)"""
        customer = CreditService(self.db).get_customer_model(actor.tenant_id, customer_id)
        settings = self.get_or_create_settings(actor.tenant_id)
        redeemed = Decimal("0")
        pts = _dec(redeem_points)
        if pts > 0:
            if not settings.is_active:
                raise HTTPException(status_code=400, detail="Sodiqlik dasturi o‘chirilgan")
            self._add_ledger(
                actor=actor,
                customer=customer,
                entry_type="redeem",
                points=(-pts),
                sale_id=sale_id,
                note=f"Ball yechildi (savdo #{sale_id})",
            )
            redeemed = pts

        earned = self.calc_earn_points(settings, paid_amount)
        if earned > 0:
            self._add_ledger(
                actor=actor,
                customer=customer,
                entry_type="earn",
                points=earned,
                sale_id=sale_id,
                note=f"Savdo #{sale_id} uchun ball",
            )
        return redeemed, earned

    def reverse_on_cancel(
        self, actor: StoreActor | CreditActor, *, sale_id: int, customer_id: int
    ) -> None:
        rows = list(
            self.db.scalars(
                select(LoyaltyLedger).where(
                    LoyaltyLedger.tenant_id == actor.tenant_id,
                    LoyaltyLedger.sale_id == sale_id,
                    LoyaltyLedger.entry_type.in_(["earn", "redeem"]),
                )
            ).all()
        )
        if not rows:
            return
        customer = CreditService(self.db).get_customer_model(actor.tenant_id, customer_id)
        # earn ni qaytarish (−), redeem ni qaytarish (+)
        for row in rows:
            if row.entry_type == "earn":
                delta = -_dec(row.points)
                etype = "reverse"
                note = f"Bekor: savdo #{sale_id} ball bekor"
            else:
                delta = -_dec(row.points)  # redeem was negative → reverse positive
                etype = "reverse"
                note = f"Bekor: savdo #{sale_id} ball qaytarildi"
            if delta == 0:
                continue
            try:
                self._add_ledger(
                    actor=actor,
                    customer=customer,
                    entry_type=etype,
                    points=delta,
                    sale_id=sale_id,
                    note=note,
                )
            except HTTPException:
                # ball yetmasa — 0 gacha
                bal = _dec(customer.loyalty_points)
                if bal > 0 and delta < 0:
                    self._add_ledger(
                        actor=actor,
                        customer=customer,
                        entry_type=etype,
                        points=(-bal),
                        sale_id=sale_id,
                        note=note + " (qisman)",
                    )

    def adjust(
        self, actor: StoreActor, customer_id: int, payload: LoyaltyAdjustIn
    ) -> LoyaltyProfileOut:
        customer = CreditService(self.db).get_customer_model(actor.tenant_id, customer_id)
        pts = _dec(payload.points).quantize(Decimal("0.01"))
        if pts == 0:
            raise HTTPException(status_code=400, detail="Ball 0 bo‘lmasin")
        self._add_ledger(
            actor=actor,
            customer=customer,
            entry_type="adjust",
            points=pts,
            note=(payload.note or "").strip() or "Qo‘lda tuzatish",
        )
        self.db.commit()
        return self.get_profile(actor.tenant_id, customer_id)

    def list_customers(
        self,
        tenant_id: int,
        *,
        page: int = 1,
        page_size: int = 25,
        q: str | None = None,
        with_points_only: bool = False,
    ) -> LoyaltyCustomerPageOut:
        filters = [Customer.tenant_id == tenant_id, Customer.is_active.is_(True)]
        term = (q or "").strip()
        if term:
            filters.append(
                or_(Customer.name.ilike(f"%{term}%"), Customer.phone.ilike(f"%{term}%"))
            )
        if with_points_only:
            filters.append(Customer.loyalty_points > 0)

        total = int(
            self.db.scalar(select(func.count()).select_from(Customer).where(*filters)) or 0
        )
        page, page_size, pages = _page_meta(total, page, page_size)
        rows = list(
            self.db.scalars(
                select(Customer)
                .where(*filters)
                .order_by(Customer.loyalty_points.desc(), Customer.name.asc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )

        credit = CreditService(self.db)
        bals = credit._balances(tenant_id, [c.id for c in rows])
        sales_stats = self._sales_stats(tenant_id, [c.id for c in rows])

        items: list[LoyaltyCustomerOut] = []
        for c in rows:
            bal, charged, paid = bals.get(c.id, (Decimal("0"), Decimal("0"), Decimal("0")))
            sc, st = sales_stats.get(c.id, (0, Decimal("0")))
            items.append(
                LoyaltyCustomerOut(
                    customer=credit._to_customer_out(c, bal, charged, paid),
                    sales_count=sc,
                    sales_total=st,
                )
            )

        members = int(
            self.db.scalar(
                select(func.count()).select_from(Customer).where(
                    Customer.tenant_id == tenant_id,
                    Customer.is_active.is_(True),
                    Customer.loyalty_points > 0,
                )
            )
            or 0
        )
        points_total = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(Customer.loyalty_points), 0)).where(
                    Customer.tenant_id == tenant_id,
                    Customer.is_active.is_(True),
                )
            )
        )

        return LoyaltyCustomerPageOut(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
            members_count=members,
            points_total=points_total.quantize(Decimal("0.01")),
        )

    def _sales_stats(
        self, tenant_id: int, customer_ids: list[int]
    ) -> dict[int, tuple[int, Decimal]]:
        if not customer_ids:
            return {}
        rows = self.db.execute(
            select(
                Sale.customer_id,
                func.count(Sale.id),
                func.coalesce(func.sum(Sale.total), 0),
            )
            .where(
                Sale.tenant_id == tenant_id,
                Sale.customer_id.in_(customer_ids),
                Sale.status != "cancelled",
            )
            .group_by(Sale.customer_id)
        ).all()
        return {
            int(cid): (int(cnt), _dec(total).quantize(Decimal("0.01")))
            for cid, cnt, total in rows
            if cid is not None
        }

    def get_profile(self, tenant_id: int, customer_id: int) -> LoyaltyProfileOut:
        credit = CreditService(self.db)
        detail = credit.get_customer_detail(tenant_id, customer_id)
        stats = self._sales_stats(tenant_id, [customer_id]).get(
            customer_id, (0, Decimal("0"))
        )
        ledger = list(
            self.db.scalars(
                select(LoyaltyLedger)
                .where(
                    LoyaltyLedger.tenant_id == tenant_id,
                    LoyaltyLedger.customer_id == customer_id,
                )
                .order_by(LoyaltyLedger.id.desc())
                .limit(100)
            ).all()
        )
        sales = list(
            self.db.scalars(
                select(Sale)
                .where(
                    Sale.tenant_id == tenant_id,
                    Sale.customer_id == customer_id,
                )
                .order_by(Sale.id.desc())
                .limit(20)
            ).all()
        )
        return LoyaltyProfileOut(
            customer=detail.customer,
            sales_count=stats[0],
            sales_total=stats[1],
            ledger=[LoyaltyLedgerOut.model_validate(x) for x in ledger],
            recent_sales=[
                LoyaltySaleBrief(
                    id=s.id,
                    total=_dec(s.total),
                    payment_method=s.payment_method,
                    status=s.status,
                    created_at=s.created_at,
                    discount=_dec(s.discount),
                )
                for s in sales
            ],
            settings=self.settings_out(tenant_id),
        )
