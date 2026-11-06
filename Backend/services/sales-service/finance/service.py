from datetime import date, timedelta
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from finance.deps import StoreActor
from finance.models import Expense
from finance.schemas import (
    CategorySliceOut,
    ExpenseCreate,
    ExpenseOut,
    ExpensePageOut,
    ExpenseUpdate,
    FinanceOverviewOut,
)
from reports.service import ReportService

CATEGORY_LABELS: dict[str, str] = {
    "rent": "Ijara",
    "salary": "Ish haqi",
    "utilities": "Kommunal",
    "supply": "Ta’minot / xomashyo",
    "transport": "Transport",
    "tax": "Soliq / ruxsatnoma",
    "other": "Boshqa",
}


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


class FinanceService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _to_out(self, row: Expense) -> ExpenseOut:
        return ExpenseOut(
            id=row.id,
            tenant_id=row.tenant_id,
            category=row.category,
            title=row.title,
            amount=row.amount,
            pay_method=row.pay_method,
            spent_on=row.spent_on,
            note=row.note,
            created_by_name=row.created_by_name,
            created_at=row.created_at,
        )

    def list_expenses(
        self,
        tenant_id: int,
        *,
        page: int = 1,
        page_size: int = 50,
        date_from: date | None = None,
        date_to: date | None = None,
        category: str | None = None,
        q: str | None = None,
    ) -> ExpensePageOut:
        end = date_to or date.today()
        start = date_from or (end - timedelta(days=29))
        if end < start:
            start, end = end, start

        filters = [
            Expense.tenant_id == tenant_id,
            Expense.spent_on >= start,
            Expense.spent_on <= end,
        ]
        if category:
            filters.append(Expense.category == category)
        term = (q or "").strip()
        if term:
            filters.append(
                or_(
                    Expense.title.ilike(f"%{term}%"),
                    Expense.note.ilike(f"%{term}%"),
                )
            )

        total = int(
            self.db.scalar(select(func.count()).select_from(Expense).where(*filters)) or 0
        )
        expenses_total = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(Expense.amount), 0)).where(*filters)
            )
        )
        page, page_size, pages = _page_meta(total, page, page_size)
        rows = list(
            self.db.scalars(
                select(Expense)
                .where(*filters)
                .order_by(Expense.spent_on.desc(), Expense.id.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        return ExpensePageOut(
            items=[self._to_out(r) for r in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
            expenses_total=expenses_total.quantize(Decimal("0.01")),
        )

    def get_expense(self, tenant_id: int, expense_id: int) -> Expense:
        row = self.db.scalar(
            select(Expense).where(Expense.id == expense_id, Expense.tenant_id == tenant_id)
        )
        if not row:
            raise HTTPException(status_code=404, detail="Xarajat topilmadi")
        return row

    def create_expense(self, actor: StoreActor, payload: ExpenseCreate) -> ExpenseOut:
        title = payload.title.strip()
        if not title:
            raise HTTPException(status_code=400, detail="Sarlavha majburiy")
        row = Expense(
            tenant_id=actor.tenant_id,
            category=payload.category,
            title=title,
            amount=_dec(payload.amount).quantize(Decimal("0.01")),
            pay_method=payload.pay_method,
            spent_on=payload.spent_on,
            note=(payload.note or "").strip() or None,
            created_by_actor=actor.actor,
            created_by_id=actor.employee_id,
            created_by_name=actor.name,
        )
        self.db.add(row)
        self.db.flush()
        from audit.service import AuditService

        AuditService(self.db).log(
            tenant_id=actor.tenant_id,
            action="expense_create",
            entity_type="expense",
            entity_id=row.id,
            amount=row.amount,
            summary=f"Xarajat: {row.title}",
            detail=f"{row.category} · {row.spent_on}",
            created_by_actor=actor.actor,
            created_by_id=actor.employee_id,
            created_by_name=actor.name,
        )
        self.db.commit()
        self.db.refresh(row)
        return self._to_out(row)

    def update_expense(
        self, actor: StoreActor, expense_id: int, payload: ExpenseUpdate
    ) -> ExpenseOut:
        row = self.get_expense(actor.tenant_id, expense_id)
        data = payload.model_dump(exclude_unset=True)
        if "title" in data and data["title"] is not None:
            title = str(data["title"]).strip()
            if not title:
                raise HTTPException(status_code=400, detail="Sarlavha bo‘sh bo‘lmasin")
            row.title = title
        if "category" in data and data["category"] is not None:
            row.category = data["category"]
        if "amount" in data and data["amount"] is not None:
            row.amount = _dec(data["amount"]).quantize(Decimal("0.01"))
        if "pay_method" in data and data["pay_method"] is not None:
            row.pay_method = data["pay_method"]
        if "spent_on" in data and data["spent_on"] is not None:
            row.spent_on = data["spent_on"]
        if "note" in data:
            row.note = (str(data["note"]).strip() if data["note"] else None) or None
        self.db.commit()
        self.db.refresh(row)
        return self._to_out(row)

    def delete_expense(self, actor: StoreActor, expense_id: int) -> None:
        row = self.get_expense(actor.tenant_id, expense_id)
        from audit.service import AuditService

        AuditService(self.db).log(
            tenant_id=actor.tenant_id,
            action="expense_delete",
            entity_type="expense",
            entity_id=row.id,
            amount=row.amount,
            summary=f"Xarajat o‘chirildi: {row.title}",
            detail=f"{row.category} · {row.spent_on}",
            created_by_actor=actor.actor,
            created_by_id=actor.employee_id,
            created_by_name=actor.name,
        )
        self.db.delete(row)
        self.db.commit()

    def overview(
        self, tenant_id: int, date_from: date | None, date_to: date | None
    ) -> FinanceOverviewOut:
        end = date_to or date.today()
        start = date_from or (end - timedelta(days=29))
        if end < start:
            start, end = end, start

        sales = ReportService(self.db).summary(tenant_id, start, end)
        expenses_total = _dec(
            self.db.scalar(
                select(func.coalesce(func.sum(Expense.amount), 0)).where(
                    Expense.tenant_id == tenant_id,
                    Expense.spent_on >= start,
                    Expense.spent_on <= end,
                )
            )
        ).quantize(Decimal("0.01"))

        cat_rows = self.db.execute(
            select(Expense.category, func.coalesce(func.sum(Expense.amount), 0))
            .where(
                Expense.tenant_id == tenant_id,
                Expense.spent_on >= start,
                Expense.spent_on <= end,
            )
            .group_by(Expense.category)
            .order_by(func.sum(Expense.amount).desc())
        ).all()

        by_category: list[CategorySliceOut] = []
        for cat, amt in cat_rows:
            amount = _dec(amt).quantize(Decimal("0.01"))
            share = (
                ((amount / expenses_total) * Decimal("100")).quantize(Decimal("0.1"))
                if expenses_total > 0
                else Decimal("0")
            )
            by_category.append(
                CategorySliceOut(
                    category=str(cat),
                    label=CATEGORY_LABELS.get(str(cat), str(cat)),
                    amount=amount,
                    share=share,
                )
            )

        profit = (sales.net_sales - expenses_total).quantize(Decimal("0.01"))
        return FinanceOverviewOut(
            date_from=start,
            date_to=end,
            sales_total=sales.sales_total,
            returns_total=sales.returns_total,
            net_sales=sales.net_sales,
            expenses_total=expenses_total,
            profit=profit,
            credit_payments=sales.credit_payments,
            open_debt=sales.open_debt,
            by_category=by_category,
        )
