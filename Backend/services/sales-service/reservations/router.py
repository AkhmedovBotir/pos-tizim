from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from core.database import get_db
from reservations.deps import StoreActor, get_reservation_actor
from reservations.schemas import (
    ReservationAssignCourierIn,
    ReservationConfirmIn,
    ReservationCreate,
    ReservationFulfillIn,
    ReservationOut,
    ReservationPageOut,
    ReservationSettingsOut,
    ReservationSettingsUpdate,
    ReservationUpdate,
)
from reservations.service import ReservationService

router = APIRouter(prefix="/reservations", tags=["reservations"])


@router.get("/settings", response_model=ReservationSettingsOut)
def get_settings(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reservation_actor),
) -> ReservationSettingsOut:
    return ReservationService(db).settings_out(actor.tenant_id)


@router.put("/settings", response_model=ReservationSettingsOut)
def update_settings(
    payload: ReservationSettingsUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reservation_actor),
) -> ReservationSettingsOut:
    return ReservationService(db).update_settings(actor, payload)


@router.get("", response_model=ReservationPageOut)
def list_reservations(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    status: str | None = Query(None),
    q: str | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reservation_actor),
) -> ReservationPageOut:
    return ReservationService(db).list_reservations(
        actor, page=page, page_size=page_size, status=status, q=q
    )


@router.post("", response_model=ReservationOut, status_code=status.HTTP_201_CREATED)
def create_reservation(
    payload: ReservationCreate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reservation_actor),
) -> ReservationOut:
    return ReservationService(db).create(actor, payload)


@router.get("/{reservation_id}", response_model=ReservationOut)
def get_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reservation_actor),
) -> ReservationOut:
    return ReservationService(db).get(actor, reservation_id)


@router.put("/{reservation_id}", response_model=ReservationOut)
def update_reservation(
    reservation_id: int,
    payload: ReservationUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reservation_actor),
) -> ReservationOut:
    return ReservationService(db).update(actor, reservation_id, payload)


@router.post("/{reservation_id}/confirm", response_model=ReservationOut)
def confirm_reservation(
    reservation_id: int,
    payload: ReservationConfirmIn | None = None,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reservation_actor),
) -> ReservationOut:
    return ReservationService(db).confirm(
        actor, reservation_id, payload or ReservationConfirmIn()
    )


@router.post("/{reservation_id}/cancel", response_model=ReservationOut)
def cancel_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reservation_actor),
) -> ReservationOut:
    return ReservationService(db).cancel(actor, reservation_id)


@router.post("/{reservation_id}/fulfill", response_model=ReservationOut)
def fulfill_reservation(
    reservation_id: int,
    payload: ReservationFulfillIn,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reservation_actor),
) -> ReservationOut:
    return ReservationService(db).fulfill(actor, reservation_id, payload)


@router.post("/{reservation_id}/assign-courier", response_model=ReservationOut)
def assign_courier(
    reservation_id: int,
    payload: ReservationAssignCourierIn,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reservation_actor),
) -> ReservationOut:
    return ReservationService(db).assign_courier(actor, reservation_id, payload)


@router.get("/{reservation_id}/receipt")
def get_reservation_receipt(
    reservation_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reservation_actor),
):
    return ReservationService(db).render_receipt(actor, reservation_id)
