from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from core.database import get_db
from supply.deps import StoreActor, get_supply_actor
from supply.schemas import (
    SupplyOrderCreate,
    SupplyOrderOut,
    SupplyOrderPageOut,
    SupplyOrderUpdate,
    SupplySuggestionsOut,
)
from supply.service import SupplyService

router = APIRouter(prefix="/supply", tags=["supply"])


@router.get("/suggestions", response_model=SupplySuggestionsOut)
def list_suggestions(
    days: int = Query(14, ge=1, le=90),
    cover_days: int = Query(14, ge=1, le=90),
    low_only: bool = Query(False),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supply_actor),
) -> SupplySuggestionsOut:
    return SupplyService(db).suggestions(
        actor, days=days, cover_days=cover_days, low_only=low_only
    )


@router.get("/orders", response_model=SupplyOrderPageOut)
def list_orders(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    status: str | None = Query(None),
    q: str | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supply_actor),
) -> SupplyOrderPageOut:
    return SupplyService(db).list_orders(
        actor.tenant_id,
        page=page,
        page_size=page_size,
        status=status,
        q=q,
    )


@router.post("/orders", response_model=SupplyOrderOut, status_code=status.HTTP_201_CREATED)
def create_order(
    payload: SupplyOrderCreate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supply_actor),
) -> SupplyOrderOut:
    return SupplyService(db).create(actor, payload)


@router.get("/orders/{order_id}", response_model=SupplyOrderOut)
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supply_actor),
) -> SupplyOrderOut:
    return SupplyService(db).get(actor.tenant_id, order_id)


@router.put("/orders/{order_id}", response_model=SupplyOrderOut)
def update_order(
    order_id: int,
    payload: SupplyOrderUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supply_actor),
) -> SupplyOrderOut:
    return SupplyService(db).update(actor, order_id, payload)


@router.post("/orders/{order_id}/submit", response_model=SupplyOrderOut)
def submit_order(
    order_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supply_actor),
) -> SupplyOrderOut:
    return SupplyService(db).submit(actor, order_id)


@router.post("/orders/{order_id}/receive", response_model=SupplyOrderOut)
def receive_order(
    order_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supply_actor),
) -> SupplyOrderOut:
    return SupplyService(db).receive(actor, order_id)


@router.post("/orders/{order_id}/cancel", response_model=SupplyOrderOut)
def cancel_order(
    order_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supply_actor),
) -> SupplyOrderOut:
    return SupplyService(db).cancel(actor, order_id)
