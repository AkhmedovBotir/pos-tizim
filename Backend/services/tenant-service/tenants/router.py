from fastapi import APIRouter, Depends, Header, status
from sqlalchemy.orm import Session

from core.database import get_db
from tenants.deps import get_store_session
from tenants.models import Tenant
from tenants.schemas import (
    ModuleAccessUpdate,
    ModuleHotkeysUpdate,
    StoreLoginRequest,
    StoreLoginResponse,
    StoreSessionOut,
    TenantCreate,
    TenantOut,
    TenantUpdate,
)
from tenants.service import TenantService
from tenants.session import StoreSession

router = APIRouter(prefix="/tenants", tags=["tenants"])


@router.post("/login", response_model=StoreLoginResponse)
def store_login(payload: StoreLoginRequest, db: Session = Depends(get_db)) -> StoreLoginResponse:
    return TenantService(db).login(payload)


@router.get("/me", response_model=StoreSessionOut)
def store_me(
    session: StoreSession = Depends(get_store_session),
    db: Session = Depends(get_db),
    x_branch_id: str | None = Header(default=None, alias="X-Branch-Id"),
) -> StoreSessionOut:
    requested: int | None = None
    if x_branch_id and x_branch_id.strip().isdigit():
        requested = int(x_branch_id.strip())
    return TenantService(db).build_session_out(session, requested_branch_id=requested)


@router.get("", response_model=list[TenantOut])
def list_tenants(db: Session = Depends(get_db)) -> list[Tenant]:
    return TenantService(db).list_tenants()


@router.post("", response_model=TenantOut, status_code=status.HTTP_201_CREATED)
def create_tenant(payload: TenantCreate, db: Session = Depends(get_db)) -> Tenant:
    return TenantService(db).create_tenant(payload)


@router.get("/modules/hotkeys")
def get_module_hotkeys(db: Session = Depends(get_db)) -> dict[str, str]:
    return TenantService(db).get_module_hotkeys()


@router.put("/modules/hotkeys")
def set_module_hotkeys(
    payload: ModuleHotkeysUpdate, db: Session = Depends(get_db)
) -> dict[str, str]:
    return TenantService(db).set_module_hotkeys(payload.hotkeys)


@router.get("/{tenant_id}", response_model=TenantOut)
def get_tenant(tenant_id: int, db: Session = Depends(get_db)) -> Tenant:
    return TenantService(db).get_tenant(tenant_id)


@router.put("/{tenant_id}", response_model=TenantOut)
def update_tenant(
    tenant_id: int,
    payload: TenantUpdate,
    db: Session = Depends(get_db),
) -> Tenant:
    return TenantService(db).update_tenant(tenant_id, payload)


@router.delete("/{tenant_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tenant(tenant_id: int, db: Session = Depends(get_db)) -> None:
    TenantService(db).delete_tenant(tenant_id)


@router.get("/{tenant_id}/modules")
def get_modules(tenant_id: int, db: Session = Depends(get_db)) -> dict:
    return TenantService(db).get_modules(tenant_id)


@router.put("/{tenant_id}/modules")
def set_modules(
    tenant_id: int,
    payload: ModuleAccessUpdate,
    db: Session = Depends(get_db),
) -> dict:
    return TenantService(db).set_modules(tenant_id, payload)
