from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from core.database import get_db
from returns.deps import StoreActor as HistoryActor
from returns.deps import get_history_actor
from sales.deps import StoreActor, get_store_actor
from sales.schemas import (
    PosCartPayload,
    PosHeldCartPayload,
    SaleCreate,
    SaleOut,
    SalePageOut,
)
from sales.service import SaleService

router = APIRouter(prefix="/sales", tags=["sales"])


@router.get("/cart", response_model=PosCartPayload)
def get_pos_cart(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> PosCartPayload:
    return SaleService(db).get_pos_cart(actor)


@router.put("/cart", response_model=PosCartPayload)
def save_pos_cart(
    payload: PosCartPayload,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> PosCartPayload:
    return SaleService(db).save_pos_cart(actor, payload)


@router.delete("/cart")
def clear_pos_cart(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> dict:
    return SaleService(db).clear_pos_cart(actor)


@router.get("/held-carts", response_model=list[PosHeldCartPayload])
def list_held_carts(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> list[PosHeldCartPayload]:
    return SaleService(db).list_held_carts(actor)


@router.post("/held-carts", response_model=PosHeldCartPayload)
def save_held_cart(
    payload: PosHeldCartPayload,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> PosHeldCartPayload:
    return SaleService(db).save_held_cart(actor, payload)


@router.delete("/held-carts/{held_id}")
def delete_held_cart(
    held_id: str,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> dict:
    return SaleService(db).delete_held_cart(actor, held_id)


@router.delete("/held-carts")
def clear_held_carts(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> dict:
    return SaleService(db).clear_held_carts(actor)



@router.get("", response_model=SalePageOut)
def list_sales(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    shift_id: int | None = Query(None),
    q: str | None = Query(None),
    status_filter: str | None = Query(None, alias="status"),
    payment_method: str | None = Query(None),
    sold_by_id: int | None = Query(None),
    min_amount: Decimal | None = Query(None),
    max_amount: Decimal | None = Query(None),
    order_by: str | None = Query(None),
    branch_id: int | None = Query(None),
    date_from: datetime | None = Query(None),
    date_to: datetime | None = Query(None),
    db: Session = Depends(get_db),
    actor: HistoryActor = Depends(get_history_actor),
) -> SalePageOut:
    effective_branch = branch_id if branch_id is not None else (getattr(actor, "branch_id", None) or None)
    return SaleService(db).list_sales(
        actor.tenant_id,
        page=page,
        page_size=page_size,
        shift_id=shift_id,
        q=q,
        status=status_filter,
        payment_method=payment_method,
        sold_by_id=sold_by_id,
        min_amount=min_amount,
        max_amount=max_amount,
        order_by=order_by,
        date_from=date_from,
        date_to=date_to,
        branch_id=effective_branch,
    )


@router.post("", response_model=SaleOut, status_code=status.HTTP_201_CREATED)
def create_sale(
    payload: SaleCreate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> SaleOut:
    return SaleService(db).create_sale(actor, payload)


@router.get("/{sale_id}", response_model=SaleOut)
def get_sale(
    sale_id: int,
    db: Session = Depends(get_db),
    actor: HistoryActor = Depends(get_history_actor),
) -> SaleOut:
    return SaleService(db).get_sale(actor.tenant_id, sale_id)
