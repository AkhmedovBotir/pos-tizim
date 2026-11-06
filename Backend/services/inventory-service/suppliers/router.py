from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from core.database import get_db
from suppliers.deps import StoreActor, get_supplier_actor, get_supplier_or_inventory_actor
from suppliers.schemas import SupplierCreate, SupplierOut, SupplierPageOut, SupplierUpdate
from suppliers.service import SupplierService

router = APIRouter(prefix="/suppliers", tags=["suppliers"])


@router.get("", response_model=SupplierPageOut)
def list_suppliers(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    q: str | None = Query(None),
    active_only: bool = Query(False),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supplier_or_inventory_actor),
) -> SupplierPageOut:
    return SupplierService(db).list_suppliers(
        actor.tenant_id,
        page=page,
        page_size=page_size,
        q=q,
        active_only=active_only,
    )


@router.post("", response_model=SupplierOut, status_code=status.HTTP_201_CREATED)
def create_supplier(
    payload: SupplierCreate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supplier_actor),
) -> SupplierOut:
    return SupplierService(db).create(actor, payload)


@router.get("/{supplier_id}", response_model=SupplierOut)
def get_supplier(
    supplier_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supplier_or_inventory_actor),
) -> SupplierOut:
    return SupplierService(db).get(actor.tenant_id, supplier_id)


@router.put("/{supplier_id}", response_model=SupplierOut)
def update_supplier(
    supplier_id: int,
    payload: SupplierUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_supplier_actor),
) -> SupplierOut:
    return SupplierService(db).update(actor, supplier_id, payload)
