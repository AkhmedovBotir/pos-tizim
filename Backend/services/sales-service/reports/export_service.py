from datetime import datetime, timezone
from decimal import Decimal
import json
from pathlib import Path
from typing import Any

from fastapi import HTTPException
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from ereceipt.storage import MEDIA_ROOT
from reports.deps import StoreActor
from reports.models import ReportExportRequest, gen_export_id
from reports.schemas import ReportExportCreate, ReportExportOut
from sales.models import Sale, SaleLine

EXPORTS_DIR = MEDIA_ROOT / "exports"


def _safe_dt(val: Any) -> datetime | None:
    if not val:
        return None
    if isinstance(val, datetime):
        return val
    try:
        s = str(val).replace("Z", "+00:00")
        if len(s) == 10:
            return datetime.fromisoformat(f"{s}T00:00:00")
        return datetime.fromisoformat(s)
    except Exception:
        return None


def _format_money(val: Any) -> str:
    try:
        n = float(val or 0)
        return f"{n:,.0f}".replace(",", " ")
    except Exception:
        return "0"


class ReportExportService:
    def __init__(self, db: Session):
        self.db = db
        EXPORTS_DIR.mkdir(parents=True, exist_ok=True)

    def list_exports(self, tenant_id: int, limit: int = 50) -> list[ReportExportOut]:
        rows = list(
            self.db.scalars(
                select(ReportExportRequest)
                .where(ReportExportRequest.tenant_id == tenant_id)
                .order_by(ReportExportRequest.created_at.desc())
                .limit(limit)
            ).all()
        )
        return [self._to_out(r) for r in rows]

    def get_export_file(self, tenant_id: int, export_id: str) -> tuple[Path, str]:
        req = self.db.scalar(
            select(ReportExportRequest).where(
                ReportExportRequest.id == export_id,
                ReportExportRequest.tenant_id == tenant_id,
            )
        )
        if not req or not req.file_path:
            raise HTTPException(status_code=404, detail="Eksport fayli topilmadi")
        path = Path(req.file_path)
        if not path.is_file():
            raise HTTPException(status_code=404, detail="Fayl server diskida topilmadi")
        return path, req.file_name or f"{export_id}.xlsx"

    def delete_export(self, tenant_id: int, export_id: str) -> bool:
        req = self.db.scalar(
            select(ReportExportRequest).where(
                ReportExportRequest.id == export_id,
                ReportExportRequest.tenant_id == tenant_id,
            )
        )
        if not req:
            return False
        if req.file_path:
            try:
                p = Path(req.file_path)
                if p.is_file():
                    p.unlink()
            except Exception:
                pass
        self.db.delete(req)
        self.db.commit()
        return True

    def create_export(
        self, actor: StoreActor, payload: ReportExportCreate
    ) -> ReportExportOut:
        tenant_id = actor.tenant_id
        filters = payload.filters or {}
        scope = payload.scope or "filtered"

        export_id = gen_export_id()
        created_by = getattr(actor, "name", None) or getattr(actor, "actor", "Kassir")
        now_str = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
        file_name = f"savdolar_{tenant_id}_{now_str}.xlsx"
        file_path = EXPORTS_DIR / file_name

        # Query sales
        query_filters = [Sale.tenant_id == tenant_id]

        if scope == "filtered":
            branch_id = filters.get("branch_id")
            if branch_id:
                query_filters.append(Sale.branch_id == int(branch_id))
            status = filters.get("status")
            if status:
                query_filters.append(Sale.status == status)
            payment_method = filters.get("payment_method")
            if payment_method:
                query_filters.append(Sale.payment_method == payment_method)
            sold_by_id = filters.get("sold_by_id")
            if sold_by_id:
                query_filters.append(Sale.sold_by_id == int(sold_by_id))
            min_amount = filters.get("min_amount")
            if min_amount is not None and str(min_amount).strip():
                query_filters.append(Sale.total >= Decimal(str(min_amount)))
            max_amount = filters.get("max_amount")
            if max_amount is not None and str(max_amount).strip():
                query_filters.append(Sale.total <= Decimal(str(max_amount)))
            d_from = _safe_dt(filters.get("date_from"))
            if d_from:
                query_filters.append(Sale.created_at >= d_from)
            d_to = _safe_dt(filters.get("date_to"))
            if d_to:
                if len(str(filters.get("date_to"))) == 10:
                    # include full day
                    d_to = d_to.replace(hour=23, minute=59, second=59)
                query_filters.append(Sale.created_at <= d_to)

            term = (filters.get("q") or "").strip()
            if term:
                if term.isdigit():
                    query_filters.append(
                        or_(
                            Sale.id == int(term),
                            Sale.sold_by_name.ilike(f"%{term}%"),
                            Sale.customer_name.ilike(f"%{term}%"),
                        )
                    )
                else:
                    query_filters.append(
                        or_(
                            Sale.sold_by_name.ilike(f"%{term}%"),
                            Sale.customer_name.ilike(f"%{term}%"),
                            Sale.note.ilike(f"%{term}%"),
                            Sale.lines.any(SaleLine.product_name.ilike(f"%{term}%")),
                            Sale.lines.any(SaleLine.product_barcode.ilike(f"%{term}%")),
                        )
                    )

        sales = list(
            self.db.scalars(
                select(Sale)
                .options(selectinload(Sale.lines))
                .where(*query_filters)
                .order_by(Sale.id.desc())
            ).unique().all()
        )

        total_rows = len(sales)
        total_amount = sum((Decimal(str(s.total or 0)) for s in sales), Decimal("0"))
        cash_total = sum((Decimal(str(s.cash_amount or 0)) for s in sales), Decimal("0"))
        card_total = sum((Decimal(str(s.card_amount or 0)) for s in sales), Decimal("0"))
        credit_total = sum((Decimal(str(s.credit_amount or 0)) for s in sales), Decimal("0"))
        discount_total = sum((Decimal(str(s.discount or 0)) for s in sales), Decimal("0"))

        # Build human-readable summary
        summary_parts = []
        if scope == "all":
            summary_parts.append("Barcha savdolar")
        else:
            if filters.get("date_from") or filters.get("date_to"):
                df = filters.get("date_from", "—")
                dt = filters.get("date_to", "—")
                summary_parts.append(f"{df} — {dt}")
            if filters.get("payment_method"):
                pm_names = {"cash": "Naqd", "card": "Karta", "credit": "Nasiya", "mixed": "Aralash"}
                summary_parts.append(pm_names.get(filters["payment_method"], filters["payment_method"]))
            if filters.get("status"):
                st_names = {"completed": "Bajarilgan", "cancelled": "Bekor qilingan", "returned": "Qaytarilgan"}
                summary_parts.append(st_names.get(filters["status"], filters["status"]))
            if filters.get("q"):
                summary_parts.append(f'"{filters["q"]}"')
        if not summary_parts:
            summary_parts.append("To'liq ro'yxat")
        summary_parts.append(f"{total_rows} ta savdo")
        filters_summary = " · ".join(summary_parts)

        # Generate Excel
        self._generate_workbook(
            file_path=file_path,
            sales=sales,
            export_id=export_id,
            created_by=str(created_by),
            filters_summary=filters_summary,
            total_amount=total_amount,
            cash_total=cash_total,
            card_total=card_total,
            credit_total=credit_total,
            discount_total=discount_total,
        )

        download_url = f"/sales/reports/exports/{export_id}/download"

        req = ReportExportRequest(
            id=export_id,
            tenant_id=tenant_id,
            created_by_name=str(created_by),
            scope=scope,
            filters_summary=filters_summary,
            filters_json=json.dumps(filters, ensure_ascii=False),
            status="completed",
            total_rows=total_rows,
            total_amount=total_amount,
            file_name=file_name,
            file_path=str(file_path),
            download_url=download_url,
            completed_at=datetime.now(timezone.utc),
        )
        self.db.add(req)
        self.db.commit()
        self.db.refresh(req)
        return self._to_out(req)

    def _generate_workbook(
        self,
        *,
        file_path: Path,
        sales: list[Sale],
        export_id: str,
        created_by: str,
        filters_summary: str,
        total_amount: Decimal,
        cash_total: Decimal,
        card_total: Decimal,
        credit_total: Decimal,
        discount_total: Decimal,
    ) -> None:
        wb = openpyxl.Workbook()

        # Styles
        title_font = Font(name="Calibri", size=16, bold=True, color="064E3B")
        sub_font = Font(name="Calibri", size=10, italic=True, color="6B7280")
        header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
        header_fill = PatternFill(start_color="059669", end_color="059669", fill_type="solid")
        zebra_fill = PatternFill(start_color="F9FAFB", end_color="F9FAFB", fill_type="solid")
        total_font = Font(name="Calibri", size=11, bold=True, color="064E3B")
        total_fill = PatternFill(start_color="D1FAE5", end_color="D1FAE5", fill_type="solid")

        thin_side = Side(border_style="thin", color="E5E7EB")
        border_all = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
        double_bottom = Side(border_style="double", color="064E3B")
        top_thin = Side(border_style="thin", color="064E3B")
        total_border = Border(top=top_thin, bottom=double_bottom, left=thin_side, right=thin_side)

        align_center = Alignment(horizontal="center", vertical="center")
        align_left = Alignment(horizontal="left", vertical="center")
        align_right = Alignment(horizontal="right", vertical="center")

        num_fmt_money = "#,##0"

        # ---------------- SHEET 1: Savdolar ----------------
        ws1 = wb.active
        ws1.title = "Savdolar"

        # Title Block
        ws1["A1"] = "SAVDOLAR HISOBOTI (EXCEL EKSPORT)"
        ws1["A1"].font = title_font
        ws1["A2"] = (
            f"So'rov ID: {export_id} | Mas'ul: {created_by} | "
            f"Vaqt: {datetime.now().strftime('%Y-%m-%d %H:%M')} | Parametrlar: {filters_summary}"
        )
        ws1["A2"].font = sub_font

        headers = [
            "Chek №",
            "Sana va vaqt",
            "Kassir / Xodim",
            "Mijoz",
            "To'lov usuli",
            "Oraliq (so'm)",
            "Chegirma (so'm)",
            "Jami to'lov (so'm)",
            "Naqd (so'm)",
            "Karta (so'm)",
            "Nasiya (so'm)",
            "Holati",
            "Tovarlar (Nomi × Miqdori)",
            "Izoh",
        ]

        row_idx = 4
        for col_idx, h in enumerate(headers, 1):
            cell = ws1.cell(row=row_idx, column=col_idx, value=h)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = align_center
            cell.border = border_all
        ws1.row_dimensions[row_idx].height = 26

        pm_labels = {
            "cash": "Naqd",
            "card": "Karta",
            "credit": "Nasiya",
            "mixed": "Aralash",
        }
        st_labels = {
            "completed": "Bajarilgan",
            "cancelled": "Bekor qilingan",
            "returned": "Qaytarilgan",
            "partially_returned": "Qisman qaytgan",
        }

        start_data_row = 5
        for s in sales:
            row_idx += 1
            dt_str = s.created_at.strftime("%Y-%m-%d %H:%M") if s.created_at else "—"
            items_str = ", ".join(
                [f"{ln.product_name} × {float(ln.qty):g}" for ln in s.lines]
            )

            ws1.cell(row=row_idx, column=1, value=f"#{s.id}").alignment = align_center
            ws1.cell(row=row_idx, column=2, value=dt_str).alignment = align_center
            ws1.cell(row=row_idx, column=3, value=s.sold_by_name or "—").alignment = align_left
            ws1.cell(row=row_idx, column=4, value=s.customer_name or "—").alignment = align_left
            ws1.cell(
                row=row_idx, column=5, value=pm_labels.get(s.payment_method, s.payment_method)
            ).alignment = align_center

            c_sub = ws1.cell(row=row_idx, column=6, value=float(s.subtotal or 0))
            c_sub.number_format = num_fmt_money
            c_sub.alignment = align_right

            c_disc = ws1.cell(row=row_idx, column=7, value=float(s.discount or 0))
            c_disc.number_format = num_fmt_money
            c_disc.alignment = align_right

            c_tot = ws1.cell(row=row_idx, column=8, value=float(s.total or 0))
            c_tot.number_format = num_fmt_money
            c_tot.alignment = align_right

            c_cash = ws1.cell(row=row_idx, column=9, value=float(s.cash_amount or 0))
            c_cash.number_format = num_fmt_money
            c_cash.alignment = align_right

            c_card = ws1.cell(row=row_idx, column=10, value=float(s.card_amount or 0))
            c_card.number_format = num_fmt_money
            c_card.alignment = align_right

            c_cred = ws1.cell(row=row_idx, column=11, value=float(s.credit_amount or 0))
            c_cred.number_format = num_fmt_money
            c_cred.alignment = align_right

            ws1.cell(
                row=row_idx, column=12, value=st_labels.get(s.status, s.status)
            ).alignment = align_center

            ws1.cell(row=row_idx, column=13, value=items_str or "—").alignment = align_left
            ws1.cell(row=row_idx, column=14, value=s.note or "—").alignment = align_left

            # Row borders and zebra
            is_zebra = (row_idx % 2 == 0)
            for c in range(1, 15):
                cell = ws1.cell(row=row_idx, column=c)
                cell.border = border_all
                if is_zebra:
                    cell.fill = zebra_fill

        # Summary Row at the bottom
        row_idx += 1
        ws1.merge_cells(start_row=row_idx, start_column=1, end_row=row_idx, end_column=5)
        tot_label = ws1.cell(row=row_idx, column=1, value=f"JAMI ({len(sales)} ta chek):")
        tot_label.font = total_font
        tot_label.alignment = Alignment(horizontal="right", vertical="center")

        c_tot_disc = ws1.cell(row=row_idx, column=7, value=float(discount_total))
        c_tot_disc.number_format = num_fmt_money
        c_tot_disc.font = total_font
        c_tot_disc.alignment = align_right

        c_tot_all = ws1.cell(row=row_idx, column=8, value=float(total_amount))
        c_tot_all.number_format = num_fmt_money
        c_tot_all.font = total_font
        c_tot_all.alignment = align_right

        c_tot_cash = ws1.cell(row=row_idx, column=9, value=float(cash_total))
        c_tot_cash.number_format = num_fmt_money
        c_tot_cash.font = total_font
        c_tot_cash.alignment = align_right

        c_tot_card = ws1.cell(row=row_idx, column=10, value=float(card_total))
        c_tot_card.number_format = num_fmt_money
        c_tot_card.font = total_font
        c_tot_card.alignment = align_right

        c_tot_cred = ws1.cell(row=row_idx, column=11, value=float(credit_total))
        c_tot_cred.number_format = num_fmt_money
        c_tot_cred.font = total_font
        c_tot_cred.alignment = align_right

        for c in range(1, 15):
            cell = ws1.cell(row=row_idx, column=c)
            cell.border = total_border
            cell.fill = total_fill
        ws1.row_dimensions[row_idx].height = 24

        # Auto-adjust column widths
        for col in ws1.columns:
            col_letter = get_column_letter(col[0].column)
            max_len = 0
            for cell in col:
                if cell.row in (1, 2):
                    continue
                v = str(cell.value or "")
                if len(v) > max_len:
                    max_len = len(v)
            ws1.column_dimensions[col_letter].width = max(max_len + 3, 11)
        ws1.column_dimensions["M"].width = min(ws1.column_dimensions["M"].width, 40)

        # ---------------- SHEET 2: Tahliliy xulosa ----------------
        ws2 = wb.create_sheet(title="Umumiy tahlil")
        ws2["A1"] = "SAVDOLAR TAHLILI VA KO'RSATKICHLAR"
        ws2["A1"].font = title_font

        ws2.merge_cells("A3:B3")
        ws2["A3"] = "Asosiy ko'rsatkichlar"
        ws2["A3"].font = header_font
        ws2["A3"].fill = header_fill

        stats_rows = [
            ("Eksport so'rov raqami", export_id),
            ("Hisobot sanasi", datetime.now().strftime("%Y-%m-%d %H:%M")),
            ("Filtrlar tavsifi", filters_summary),
            ("Jami cheklar soni", f"{len(sales)} ta"),
            ("Jami savdo tushumi", f"{_format_money(total_amount)} so'm"),
            ("Naqd to'lovlar", f"{_format_money(cash_total)} so'm"),
            ("Karta orqali to'lovlar", f"{_format_money(card_total)} so'm"),
            ("Nasiya savdolar", f"{_format_money(credit_total)} so'm"),
            ("Berilgan chegirmalar", f"{_format_money(discount_total)} so'm"),
            (
                "O'rtacha chek",
                f"{_format_money(total_amount / len(sales)) if sales else '0'} so'm",
            ),
        ]

        cur_r = 4
        for label, val in stats_rows:
            c1 = ws2.cell(row=cur_r, column=1, value=label)
            c2 = ws2.cell(row=cur_r, column=2, value=val)
            c1.border = border_all
            c2.border = border_all
            c1.font = Font(bold=True)
            cur_r += 1

        ws2.column_dimensions["A"].width = 28
        ws2.column_dimensions["B"].width = 38

        wb.save(str(file_path))

    def _to_out(self, r: ReportExportRequest) -> ReportExportOut:
        return ReportExportOut(
            id=r.id,
            tenant_id=r.tenant_id,
            created_by_name=r.created_by_name,
            scope=r.scope,
            filters_summary=r.filters_summary,
            status=r.status,
            total_rows=r.total_rows,
            total_amount=r.total_amount,
            file_name=r.file_name,
            download_url=r.download_url,
            error_message=r.error_message,
            created_at=r.created_at,
            completed_at=r.completed_at,
        )

