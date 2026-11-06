from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from core.database import get_db
from employees.models import Employee
from employees.schemas import EmployeeCreate, EmployeeOut, EmployeeUpdate
from employees.service import EmployeeService
from tenants.deps import get_store_session
from tenants.session import StoreSession

router = APIRouter(prefix="/employees", tags=["employees"])

MODULE_ID = "06"


def _require_employees_module(session: StoreSession) -> None:
    if MODULE_ID not in (session.modules or []):
        raise HTTPException(
            status_code=403,
            detail="«Xodimlarga rollar» moduli uchun ruxsat yo‘q",
        )


def _auth_header(request: Request) -> str | None:
    return request.headers.get("Authorization")


@router.get("", response_model=list[EmployeeOut])
def list_employees(
    db: Session = Depends(get_db),
    session: StoreSession = Depends(get_store_session),
) -> list[Employee]:
    _require_employees_module(session)
    return EmployeeService(db).list_employees(session.tenant.id)


@router.post("", response_model=EmployeeOut, status_code=status.HTTP_201_CREATED)
def create_employee(
    payload: EmployeeCreate,
    request: Request,
    db: Session = Depends(get_db),
    session: StoreSession = Depends(get_store_session),
) -> Employee:
    _require_employees_module(session)
    return EmployeeService(db).create_employee(
        session.tenant.id,
        list(session.tenant.modules or []),
        payload,
        _auth_header(request),
    )


@router.get("/{employee_id}", response_model=EmployeeOut)
def get_employee(
    employee_id: int,
    db: Session = Depends(get_db),
    session: StoreSession = Depends(get_store_session),
) -> Employee:
    _require_employees_module(session)
    return EmployeeService(db).get_employee(session.tenant.id, employee_id)


@router.put("/{employee_id}", response_model=EmployeeOut)
def update_employee(
    employee_id: int,
    payload: EmployeeUpdate,
    request: Request,
    db: Session = Depends(get_db),
    session: StoreSession = Depends(get_store_session),
) -> Employee:
    _require_employees_module(session)
    return EmployeeService(db).update_employee(
        session.tenant.id,
        list(session.tenant.modules or []),
        employee_id,
        payload,
        _auth_header(request),
    )


@router.delete("/{employee_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_employee(
    employee_id: int,
    db: Session = Depends(get_db),
    session: StoreSession = Depends(get_store_session),
) -> None:
    _require_employees_module(session)
    EmployeeService(db).delete_employee(session.tenant.id, employee_id)
