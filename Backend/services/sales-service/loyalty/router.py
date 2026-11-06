from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from core.database import get_db
from loyalty.deps import StoreActor, get_loyalty_actor
from loyalty.schemas import (
    LoyaltyAdjustIn,
    LoyaltyCustomerPageOut,
    LoyaltyProfileOut,
    LoyaltySettingsOut,
    LoyaltySettingsUpdate,
)
from loyalty.service import LoyaltyService

router = APIRouter(prefix="/loyalty", tags=["loyalty"])


@router.get("/settings", response_model=LoyaltySettingsOut)
def get_settings(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_loyalty_actor),
) -> LoyaltySettingsOut:
    return LoyaltyService(db).settings_out(actor.tenant_id)


@router.put("/settings", response_model=LoyaltySettingsOut)
def update_settings(
    payload: LoyaltySettingsUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_loyalty_actor),
) -> LoyaltySettingsOut:
    return LoyaltyService(db).update_settings(actor, payload)


@router.get("/customers", response_model=LoyaltyCustomerPageOut)
def list_loyalty_customers(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    q: str | None = Query(None),
    with_points_only: bool = Query(False),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_loyalty_actor),
) -> LoyaltyCustomerPageOut:
    return LoyaltyService(db).list_customers(
        actor.tenant_id,
        page=page,
        page_size=page_size,
        q=q,
        with_points_only=with_points_only,
    )


@router.get("/customers/{customer_id}", response_model=LoyaltyProfileOut)
def get_loyalty_profile(
    customer_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_loyalty_actor),
) -> LoyaltyProfileOut:
    return LoyaltyService(db).get_profile(actor.tenant_id, customer_id)


@router.post("/customers/{customer_id}/adjust", response_model=LoyaltyProfileOut)
def adjust_points(
    customer_id: int,
    payload: LoyaltyAdjustIn,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_loyalty_actor),
) -> LoyaltyProfileOut:
    return LoyaltyService(db).adjust(actor, customer_id, payload)
