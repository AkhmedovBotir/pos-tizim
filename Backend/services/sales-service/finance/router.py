from datetime import date

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from core.database import get_db
from finance.deps import StoreActor, get_finance_actor
from finance.schemas import (
    ExpenseCreate,
    ExpenseOut,
    ExpensePageOut,
    ExpenseUpdate,
    FinanceOverviewOut,
)
from finance.service import FinanceService

router = APIRouter(prefix="/finance", tags=["finance"])


@router.get("/overview", response_model=FinanceOverviewOut)
def finance_overview(
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_finance_actor),
) -> FinanceOverviewOut:
    return FinanceService(db).overview(actor.tenant_id, date_from, date_to)


@router.get("/expenses", response_model=ExpensePageOut)
def list_expenses(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    category: str | None = Query(None),
    q: str | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_finance_actor),
) -> ExpensePageOut:
    return FinanceService(db).list_expenses(
        actor.tenant_id,
        page=page,
        page_size=page_size,
        date_from=date_from,
        date_to=date_to,
        category=category,
        q=q,
    )


@router.post("/expenses", response_model=ExpenseOut, status_code=status.HTTP_201_CREATED)
def create_expense(
    payload: ExpenseCreate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_finance_actor),
) -> ExpenseOut:
    return FinanceService(db).create_expense(actor, payload)


@router.get("/expenses/{expense_id}", response_model=ExpenseOut)
def get_expense(
    expense_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_finance_actor),
) -> ExpenseOut:
    return FinanceService(db)._to_out(
        FinanceService(db).get_expense(actor.tenant_id, expense_id)
    )


@router.put("/expenses/{expense_id}", response_model=ExpenseOut)
def update_expense(
    expense_id: int,
    payload: ExpenseUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_finance_actor),
) -> ExpenseOut:
    return FinanceService(db).update_expense(actor, expense_id, payload)


@router.delete("/expenses/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_expense(
    expense_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_finance_actor),
) -> None:
    FinanceService(db).delete_expense(actor, expense_id)
