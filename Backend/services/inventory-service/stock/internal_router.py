"""Servislararo ombor — market buyurtma uchun (X-Internal-Key)."""

from dataclasses import dataclass

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.config import settings
from core.database import get_db
from stock.schemas import (
    StockConsumeIn,
    StockConsumeOut,
    StockPageOut,
    StockRestoreIn,
    StockRestoreOut,
)
from stock.service import StockService

router = APIRouter(prefix="/internal/stock", tags=["internal-stock"])


def _check_key(x_internal_key: str | None = Header(default=None, alias="X-Internal-Key")) -> None:
    if not x_internal_key or x_internal_key != settings.internal_api_key:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Internal key yaroqsiz")


@dataclass
class _InternalActor:
    tenant_id: int
    actor: str = "system"
    employee_id: int | None = None
    name: str = "Market"
    phone: str = ""
    modules: list[str] | None = None
    authorization: str = ""
    branch_id: int = 0
    branch_is_main: bool = False
    multi_branch_enabled: bool = False

    def __post_init__(self) -> None:
        if self.modules is None:
            self.modules = ["26"]


@router.get("", response_model=StockPageOut)
def internal_list_stock(
    tenant_id: int = Query(..., ge=1),
    page: int = Query(1, ge=1),
    page_size: int = Query(100, ge=1, le=200),
    q: str | None = Query(None),
    db: Session = Depends(get_db),
    _: None = Depends(_check_key),
) -> StockPageOut:
    return StockService(db).list_stock(
        _InternalActor(tenant_id),  # type: ignore[arg-type]
        page=page,
        page_size=page_size,
        q=q,
        in_stock_only=True,
        active_only=True,
    )


@router.post("/consume", response_model=StockConsumeOut)
def internal_consume(
    payload: StockConsumeIn,
    tenant_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    _: None = Depends(_check_key),
) -> StockConsumeOut:
    return StockService(db).consume(_InternalActor(tenant_id), payload)  # type: ignore[arg-type]


@router.post("/restore", response_model=StockRestoreOut)
def internal_restore(
    payload: StockRestoreIn,
    tenant_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    _: None = Depends(_check_key),
) -> StockRestoreOut:
    return StockService(db).restore(_InternalActor(tenant_id), payload)  # type: ignore[arg-type]
