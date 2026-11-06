from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from core.database import get_db
from reports.deps import StoreActor, get_reports_actor, get_sold_qty_actor
from reports.schemas import (
    DailyReportOut,
    PaymentBreakdownOut,
    ReportSummaryOut,
    SoldByProductOut,
    TopProductsOut,
)
from reports.service import ReportService
from reports.export_service import ReportExportService
from reports.schemas import ReportExportCreate, ReportExportOut

router = APIRouter(prefix="/reports", tags=["reports"])


def _resolve_range(date_from: date | None, date_to: date | None) -> tuple[date, date]:
    end = date_to or date.today()
    start = date_from or (end - timedelta(days=6))
    return start, end


@router.get("/summary", response_model=ReportSummaryOut)
def report_summary(
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reports_actor),
) -> ReportSummaryOut:
    start, end = _resolve_range(date_from, date_to)
    return ReportService(db).summary(actor.tenant_id, start, end)


@router.get("/daily", response_model=DailyReportOut)
def report_daily(
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reports_actor),
) -> DailyReportOut:
    start, end = _resolve_range(date_from, date_to)
    return ReportService(db).daily(actor.tenant_id, start, end)


@router.get("/top-products", response_model=TopProductsOut)
def report_top_products(
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reports_actor),
) -> TopProductsOut:
    start, end = _resolve_range(date_from, date_to)
    return ReportService(db).top_products(actor.tenant_id, start, end, limit=limit)


@router.get("/payments", response_model=PaymentBreakdownOut)
def report_payments(
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reports_actor),
) -> PaymentBreakdownOut:
    start, end = _resolve_range(date_from, date_to)
    return ReportService(db).payment_breakdown(actor.tenant_id, start, end)


@router.get("/sold-by-product", response_model=SoldByProductOut)
def report_sold_by_product(
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_sold_qty_actor),
) -> SoldByProductOut:
    start, end = _resolve_range(date_from, date_to)
    return ReportService(db).sold_by_product(actor.tenant_id, start, end)


@router.get("/exports", response_model=list[ReportExportOut])
def list_exports(
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reports_actor),
) -> list[ReportExportOut]:
    return ReportExportService(db).list_exports(actor.tenant_id, limit=limit)


@router.post("/exports", response_model=ReportExportOut)
def create_export(
    payload: ReportExportCreate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reports_actor),
) -> ReportExportOut:
    return ReportExportService(db).create_export(actor, payload)


@router.get("/exports/{export_id}/download")
def download_export(
    export_id: str,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reports_actor),
) -> FileResponse:
    path, filename = ReportExportService(db).get_export_file(actor.tenant_id, export_id)
    return FileResponse(
        path,
        filename=filename,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.delete("/exports/{export_id}")
def delete_export(
    export_id: str,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_reports_actor),
) -> dict:
    success = ReportExportService(db).delete_export(actor.tenant_id, export_id)
    return {"status": "ok", "deleted": success}
