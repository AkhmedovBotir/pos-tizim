from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from core.database import get_db
from stock.deps import StoreActor, get_pos_actor, get_store_actor
from stock.schemas import (
    ReceiptCreate,
    ReceiptOut,
    StockAdjustIn,
    StockConsumeIn,
    StockConsumeOut,
    StockRestoreIn,
    StockRestoreOut,
    StockItemOut,
    StockItemUpdate,
    StockLinkCreate,
    StockPageOut,
)
from stock.service import StockService

router = APIRouter(prefix="/stock", tags=["stock"])


@router.get("", response_model=StockPageOut)
def list_stock(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    q: str | None = Query(None),
    low_only: bool = Query(False),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_pos_actor),
) -> StockPageOut:
    return StockService(db).list_stock(
        actor, page=page, page_size=page_size, q=q, low_only=low_only
    )


@router.get("/lookup", response_model=StockItemOut | None)
def lookup_stock(
    barcode: str | None = Query(None),
    q: str | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_pos_actor),
) -> StockItemOut | None:
    return StockService(db).lookup(actor, barcode=barcode, q=q)


@router.post("/consume", response_model=StockConsumeOut)
def consume_stock(
    payload: StockConsumeIn,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_pos_actor),
) -> StockConsumeOut:
    return StockService(db).consume(actor, payload)


@router.post("/restore", response_model=StockRestoreOut)
def restore_stock(
    payload: StockRestoreIn,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_pos_actor),
) -> StockRestoreOut:
    return StockService(db).restore(actor, payload)


@router.get("/alerts", response_model=list[StockItemOut])
def stock_alerts(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> list[StockItemOut]:
    page = StockService(db).list_stock(actor, page=1, page_size=100, low_only=True)
    return page.items


@router.post("", response_model=StockItemOut, status_code=status.HTTP_201_CREATED)
def link_product(
    payload: StockLinkCreate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> StockItemOut:
    return StockService(db).link_product(actor, payload)


@router.put("/{item_id}", response_model=StockItemOut)
def update_stock(
    item_id: int,
    payload: StockItemUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> StockItemOut:
    return StockService(db).update_item(actor, item_id, payload)


@router.post("/{item_id}/adjust", response_model=StockItemOut)
def adjust_stock(
    item_id: int,
    payload: StockAdjustIn,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> StockItemOut:
    return StockService(db).adjust(actor, item_id, payload)


receipts_router = APIRouter(prefix="/receipts", tags=["receipts"])


@receipts_router.get("", response_model=list[ReceiptOut])
def list_receipts(
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> list[ReceiptOut]:
    return StockService(db).list_receipts(actor, limit=limit)


@receipts_router.post("", response_model=ReceiptOut, status_code=status.HTTP_201_CREATED)
def create_receipt(
    payload: ReceiptCreate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> ReceiptOut:
    return StockService(db).create_receipt(actor, payload)


@receipts_router.get("/{receipt_id}", response_model=ReceiptOut)
def get_receipt(
    receipt_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_store_actor),
) -> ReceiptOut:
    return StockService(db).get_receipt(actor, receipt_id)
