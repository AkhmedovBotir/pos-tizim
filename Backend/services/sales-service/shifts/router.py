from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from core.database import get_db
from shifts.deps import StoreActor, get_shift_reader, get_store_actor
from shifts.models import Shift
from shifts.schemas import ShiftCloseRequest, ShiftOpenRequest, ShiftOut
from shifts.service import ShiftService

router = APIRouter(prefix="/shifts", tags=["shifts"])


@router.get("", response_model=list[ShiftOut])
def list_shifts(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_shift_reader),
) -> list[Shift]:
    return ShiftService(db).list_shifts(actor)


@router.get("/current", response_model=ShiftOut | None)
def current_shift(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_shift_reader),
) -> Shift | None:
    return ShiftService(db).get_current(actor)


@router.post("/open", response_model=ShiftOut)
def open_shift(
    payload: ShiftOpenRequest,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> Shift:
    return ShiftService(db).open_shift(actor, payload)


@router.post("/{shift_id}/close", response_model=ShiftOut)
def close_shift(
    shift_id: int,
    payload: ShiftCloseRequest,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> Shift:
    return ShiftService(db).close_shift(actor, shift_id, payload)
