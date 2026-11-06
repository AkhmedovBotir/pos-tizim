from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from core.database import get_db
from credit.deps import (
    StoreActor,
    get_credit_actor,
    get_credit_or_loyalty_actor,
    get_credit_or_sales_actor,
)
from credit.schemas import (
    CreditPaymentIn,
    CustomerCreate,
    CustomerDetailOut,
    CustomerOut,
    CustomerPageOut,
    CustomerUpdate,
)
from credit.service import CreditService

router = APIRouter(prefix="/credit", tags=["credit"])


@router.get("/customers", response_model=CustomerPageOut)
def list_customers(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    q: str | None = Query(None),
    debt_only: bool = Query(False),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_credit_or_sales_actor),
) -> CustomerPageOut:
    return CreditService(db).list_customers(
        actor.tenant_id,
        page=page,
        page_size=page_size,
        q=q,
        debt_only=debt_only,
    )


@router.post("/customers", response_model=CustomerOut, status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerCreate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_credit_or_sales_actor),
) -> CustomerOut:
    return CreditService(db).create_customer(actor, payload)


@router.get("/customers/{customer_id}", response_model=CustomerDetailOut)
def get_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_credit_or_loyalty_actor),
) -> CustomerDetailOut:
    return CreditService(db).get_customer_detail(actor.tenant_id, customer_id)


@router.put("/customers/{customer_id}", response_model=CustomerOut)
def update_customer(
    customer_id: int,
    payload: CustomerUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_credit_or_loyalty_actor),
) -> CustomerOut:
    return CreditService(db).update_customer(actor, customer_id, payload)


@router.post("/customers/{customer_id}/payments", response_model=CustomerDetailOut)
def record_payment(
    customer_id: int,
    payload: CreditPaymentIn,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_credit_actor),
) -> CustomerDetailOut:
    return CreditService(db).record_payment(actor, customer_id, payload)
