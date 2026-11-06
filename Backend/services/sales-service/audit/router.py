from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from audit.deps import StoreActor, get_audit_actor
from audit.schemas import AuditPageOut, AuditSummaryOut, SaleCancelIn
from audit.service import AuditService
from core.database import get_db
from sales.schemas import SaleOut
from sales.service import SaleService

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("/events", response_model=AuditPageOut)
def list_audit_events(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    action: str | None = Query(None),
    q: str | None = Query(None),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_audit_actor),
) -> AuditPageOut:
    return AuditService(db).list_events(
        actor.tenant_id,
        page=page,
        page_size=page_size,
        action=action,
        q=q,
        date_from=date_from,
        date_to=date_to,
    )


@router.get("/summary", response_model=AuditSummaryOut)
def audit_summary(
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_audit_actor),
) -> AuditSummaryOut:
    return AuditService(db).summary(actor.tenant_id, date_from=date_from, date_to=date_to)


@router.post("/sales/{sale_id}/cancel", response_model=SaleOut)
def cancel_sale(
    sale_id: int,
    payload: SaleCancelIn,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_audit_actor),
) -> SaleOut:
    return SaleService(db).cancel_sale(actor, sale_id, payload.reason)  # type: ignore[arg-type]
