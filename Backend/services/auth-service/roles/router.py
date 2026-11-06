from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from admins.deps import get_current_admin
from admins.models import Admin
from core.database import get_db
from roles.deps import require_admin_or_store
from roles.models import Role
from roles.schemas import RoleCreate, RoleOut, RoleUpdate
from roles.service import RoleService

router = APIRouter(prefix="/roles", tags=["roles"])


@router.get("", response_model=list[RoleOut])
def list_roles(
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
) -> list[Role]:
    return RoleService(db).list_roles()


@router.get("/active", response_model=list[RoleOut])
def list_active_roles(
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin_or_store),
) -> list[Role]:
    """Do‘kon paneli xodimlarga berish uchun faol rollar."""
    return RoleService(db).list_active_roles()


@router.post("", response_model=RoleOut, status_code=status.HTTP_201_CREATED)
def create_role(
    payload: RoleCreate,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
) -> Role:
    return RoleService(db).create_role(payload)


@router.get("/{role_id}", response_model=RoleOut)
def get_role(
    role_id: int,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
) -> Role:
    return RoleService(db).get_role(role_id)


@router.put("/{role_id}", response_model=RoleOut)
def update_role(
    role_id: int,
    payload: RoleUpdate,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
) -> Role:
    return RoleService(db).update_role(role_id, payload)


@router.delete("/{role_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_role(
    role_id: int,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
) -> None:
    RoleService(db).delete_role(role_id)
