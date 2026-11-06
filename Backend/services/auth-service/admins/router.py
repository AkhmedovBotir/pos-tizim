from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from admins.deps import get_current_admin
from admins.models import Admin
from admins.schemas import AdminCreate, AdminOut, AdminUpdate
from admins.service import AdminService
from core.database import get_db

router = APIRouter(prefix="/admins", tags=["admins"])


@router.get("", response_model=list[AdminOut])
def list_admins(
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
) -> list[Admin]:
    return AdminService(db).list_admins()


@router.post("", response_model=AdminOut, status_code=status.HTTP_201_CREATED)
def create_admin(
    payload: AdminCreate,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
) -> Admin:
    return AdminService(db).create_admin(payload)


@router.get("/{admin_id}", response_model=AdminOut)
def get_admin(
    admin_id: int,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
) -> Admin:
    return AdminService(db).get_admin(admin_id)


@router.put("/{admin_id}", response_model=AdminOut)
def update_admin(
    admin_id: int,
    payload: AdminUpdate,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
) -> Admin:
    return AdminService(db).update_admin(admin_id, payload)


@router.delete("/{admin_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_admin(
    admin_id: int,
    db: Session = Depends(get_db),
    current: Admin = Depends(get_current_admin),
) -> None:
    AdminService(db).delete_admin(admin_id, current.id)
