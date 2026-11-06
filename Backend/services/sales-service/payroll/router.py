from datetime import date

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from core.database import get_db
from payroll.deps import StoreActor, get_payroll_actor
from payroll.schemas import (
    PayrollCalcOut,
    PayrollProfileOut,
    PayrollProfileUpdate,
    PayrollProfileUpsert,
)
from payroll.service import PayrollService

router = APIRouter(prefix="/payroll", tags=["payroll"])


@router.get("/profiles", response_model=list[PayrollProfileOut])
def list_profiles(
    active_only: bool = Query(False),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_payroll_actor),
) -> list[PayrollProfileOut]:
    return PayrollService(db).list_profiles(actor.tenant_id, active_only=active_only)


@router.post("/profiles", response_model=PayrollProfileOut, status_code=status.HTTP_201_CREATED)
def upsert_profile(
    payload: PayrollProfileUpsert,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_payroll_actor),
) -> PayrollProfileOut:
    return PayrollService(db).upsert(actor, payload)


@router.put("/profiles/{profile_id}", response_model=PayrollProfileOut)
def update_profile(
    profile_id: int,
    payload: PayrollProfileUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_payroll_actor),
) -> PayrollProfileOut:
    return PayrollService(db).update(actor, profile_id, payload)


@router.delete("/profiles/{profile_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_profile(
    profile_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_payroll_actor),
) -> None:
    PayrollService(db).delete(actor, profile_id)


@router.get("/calculate", response_model=PayrollCalcOut)
def calculate_payroll(
    date_from: date = Query(...),
    date_to: date = Query(...),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_payroll_actor),
) -> PayrollCalcOut:
    return PayrollService(db).calculate(actor.tenant_id, date_from, date_to)
