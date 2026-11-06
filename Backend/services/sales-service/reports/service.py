from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

from sqlalchemy import Date, cast, func, select
from sqlalchemy.orm import Session

from credit.models import CreditEntry
from reports.schemas import (
    DailyReportOut,
    DailyRowOut,
    PaymentBreakdownOut,
    PaymentSliceOut,
    ReportSummaryOut,
    SoldByProductOut,
    SoldProductQtyOut,
    TopProductOut,
    TopProductsOut,
)
from returns.models import SaleReturn
from sales.models import Sale, SaleLine


def _dec(value: object, default: str = "0") -> Decimal:
    if value is None:
        return Decimal(default)
    return Decimal(str(value))


def _bounds(date_from: date, date_to: date) -> tuple[datetime, datetime]:
    if date_to < date_from:
        date_from, date_to = date_to, date_from
    start = datetime.combine(date_from, time.min, tzinfo=timezone.utc)
    end = datetime.combine(date_to + timedelta(days=1), time.min, tzinfo=timezone.utc)
    return start, end


class ReportService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def summary(self, tenant_id: int, date_from: date, date_to: date) -> ReportSummaryOut:
        start, end = _bounds(date_from, date_to)
        sale_filters = [
            Sale.tenant_id == tenant_id,
            Sale.created_at >= start,
            Sale.created_at < end,
            Sale.status != "cancelled",
        ]

        sales_count = int(
            self.db.scalar(select(func.count()).select_from(Sale).where(*sale_filters)) or 0
        )
        sales_total = _dec(
            self.db.scalar(select(func.coalesce(func.sum(Sale.total), 0)).where(*sale_filters))
        )
        cash_total = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(Sale.cash_amount), 0)).where(*sale_filters)
            )
        )
        card_total = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(Sale.card_amount), 0)).where(*sale_filters)
            )
        )
        credit_total = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(Sale.credit_amount), 0)).where(*sale_filters)
            )
        )
        discount_total = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(Sale.discount), 0)).where(*sale_filters)
            )
        )

        ret_filters = [
            SaleReturn.tenant_id == tenant_id,
            SaleReturn.created_at >= start,
            SaleReturn.created_at < end,
        ]
        returns_count = int(
            self.db.scalar(select(func.count()).select_from(SaleReturn).where(*ret_filters)) or 0
        )
        returns_total = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(SaleReturn.refund_amount), 0)).where(*ret_filters)
            )
        )

        credit_payments = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(-CreditEntry.amount), 0)).where(
                    CreditEntry.tenant_id == tenant_id,
                    CreditEntry.entry_type == "payment",
                    CreditEntry.created_at >= start,
                    CreditEntry.created_at < end,
                )
            )
        )
        open_debt = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(CreditEntry.amount), 0)).where(
                    CreditEntry.tenant_id == tenant_id,
                )
            )
        )
        if open_debt < 0:
            open_debt = Decimal("0")

        net = (sales_total - returns_total).quantize(Decimal("0.01"))
        avg = (
            (sales_total / sales_count).quantize(Decimal("0.01"))
            if sales_count
            else Decimal("0")
        )

        return ReportSummaryOut(
            date_from=date_from if date_from <= date_to else date_to,
            date_to=date_to if date_to >= date_from else date_from,
            sales_count=sales_count,
            sales_total=sales_total.quantize(Decimal("0.01")),
            cash_total=cash_total.quantize(Decimal("0.01")),
            card_total=card_total.quantize(Decimal("0.01")),
            credit_total=credit_total.quantize(Decimal("0.01")),
            discount_total=discount_total.quantize(Decimal("0.01")),
            returns_count=returns_count,
            returns_total=returns_total.quantize(Decimal("0.01")),
            net_sales=net,
            credit_payments=credit_payments.quantize(Decimal("0.01")),
            open_debt=open_debt.quantize(Decimal("0.01")),
            avg_ticket=avg,
        )

    def daily(self, tenant_id: int, date_from: date, date_to: date) -> DailyReportOut:
        start, end = _bounds(date_from, date_to)
        if date_to < date_from:
            date_from, date_to = date_to, date_from

        day_col = cast(Sale.created_at, Date)
        sale_rows = self.db.execute(
            select(
                day_col.label("day"),
                func.count(Sale.id),
                func.coalesce(func.sum(Sale.total), 0),
                func.coalesce(func.sum(Sale.cash_amount), 0),
                func.coalesce(func.sum(Sale.card_amount), 0),
                func.coalesce(func.sum(Sale.credit_amount), 0),
            )
            .where(
                Sale.tenant_id == tenant_id,
                Sale.created_at >= start,
                Sale.created_at < end,
                Sale.status != "cancelled",
            )
            .group_by(day_col)
            .order_by(day_col.asc())
        ).all()

        ret_day = cast(SaleReturn.created_at, Date)
        ret_map: dict[date, Decimal] = {}
        for d, amt in self.db.execute(
            select(ret_day, func.coalesce(func.sum(SaleReturn.refund_amount), 0))
            .where(
                SaleReturn.tenant_id == tenant_id,
                SaleReturn.created_at >= start,
                SaleReturn.created_at < end,
            )
            .group_by(ret_day)
        ).all():
            ret_map[d] = _dec(amt)

        by_day: dict[date, DailyRowOut] = {}
        for d, cnt, total, cash, card, credit in sale_rows:
            returns = ret_map.get(d, Decimal("0"))
            sales_total = _dec(total)
            by_day[d] = DailyRowOut(
                day=d,
                sales_count=int(cnt),
                sales_total=sales_total.quantize(Decimal("0.01")),
                cash_total=_dec(cash).quantize(Decimal("0.01")),
                card_total=_dec(card).quantize(Decimal("0.01")),
                credit_total=_dec(credit).quantize(Decimal("0.01")),
                returns_total=returns.quantize(Decimal("0.01")),
                net_sales=(sales_total - returns).quantize(Decimal("0.01")),
            )

        # return-only days
        for d, returns in ret_map.items():
            if d not in by_day:
                by_day[d] = DailyRowOut(
                    day=d,
                    returns_total=returns.quantize(Decimal("0.01")),
                    net_sales=(-returns).quantize(Decimal("0.01")),
                )

        items = [by_day[k] for k in sorted(by_day.keys())]
        return DailyReportOut(date_from=date_from, date_to=date_to, items=items)

    def top_products(
        self, tenant_id: int, date_from: date, date_to: date, limit: int = 10
    ) -> TopProductsOut:
        start, end = _bounds(date_from, date_to)
        if date_to < date_from:
            date_from, date_to = date_to, date_from
        limit = min(50, max(1, limit))

        rows = self.db.execute(
            select(
                SaleLine.product_id,
                SaleLine.product_name,
                func.coalesce(func.sum(SaleLine.qty), 0),
                func.coalesce(func.sum(SaleLine.line_total), 0),
            )
            .join(Sale, Sale.id == SaleLine.sale_id)
            .where(
                Sale.tenant_id == tenant_id,
                Sale.created_at >= start,
                Sale.created_at < end,
                Sale.status != "cancelled",
            )
            .group_by(SaleLine.product_id, SaleLine.product_name)
            .order_by(func.sum(SaleLine.line_total).desc())
            .limit(limit)
        ).all()

        return TopProductsOut(
            date_from=date_from,
            date_to=date_to,
            items=[
                TopProductOut(
                    product_id=int(pid),
                    product_name=str(name),
                    qty=_dec(qty),
                    revenue=_dec(rev).quantize(Decimal("0.01")),
                )
                for pid, name, qty, rev in rows
            ],
        )

    def sold_by_product(
        self, tenant_id: int, date_from: date, date_to: date
    ) -> SoldByProductOut:
        start, end = _bounds(date_from, date_to)
        if date_to < date_from:
            date_from, date_to = date_to, date_from

        rows = self.db.execute(
            select(
                SaleLine.product_id,
                SaleLine.product_name,
                func.coalesce(func.sum(SaleLine.qty), 0),
            )
            .join(Sale, Sale.id == SaleLine.sale_id)
            .where(
                Sale.tenant_id == tenant_id,
                Sale.created_at >= start,
                Sale.created_at < end,
                Sale.status != "cancelled",
            )
            .group_by(SaleLine.product_id, SaleLine.product_name)
            .order_by(func.sum(SaleLine.qty).desc())
        ).all()

        return SoldByProductOut(
            date_from=date_from,
            date_to=date_to,
            items=[
                SoldProductQtyOut(
                    product_id=int(pid),
                    product_name=str(name),
                    qty=_dec(qty),
                )
                for pid, name, qty in rows
            ],
        )

    def payment_breakdown(
        self, tenant_id: int, date_from: date, date_to: date
    ) -> PaymentBreakdownOut:
        summary = self.summary(tenant_id, date_from, date_to)
        slices = [
            ("cash", "Naqd", summary.cash_total),
            ("card", "Karta", summary.card_total),
            ("credit", "Nasiya", summary.credit_total),
        ]
        total = sum((a for _, _, a in slices), Decimal("0"))
        items: list[PaymentSliceOut] = []
        for method, label, amount in slices:
            share = (
                ((amount / total) * Decimal("100")).quantize(Decimal("0.1"))
                if total > 0
                else Decimal("0")
            )
            items.append(
                PaymentSliceOut(method=method, label=label, amount=amount, share=share)
            )
        return PaymentBreakdownOut(
            date_from=summary.date_from,
            date_to=summary.date_to,
            items=items,
        )
