from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from audit.models import AuditEvent
from audit.schemas import AuditEventOut, AuditPageOut, AuditSummaryOut


def _dec(value: object, default: str = "0") -> Decimal:
    if value is None:
        return Decimal(default)
    return Decimal(str(value))


def _page_meta(total: int, page: int, page_size: int) -> tuple[int, int, int]:
    page = max(1, page)
    page_size = min(100, max(1, page_size))
    pages = max(1, (total + page_size - 1) // page_size) if total else 1
    if page > pages:
        page = pages
    return page, page_size, pages


class AuditService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def log(
        self,
        *,
        tenant_id: int,
        action: str,
        entity_type: str,
        entity_id: int | None,
        summary: str,
        created_by_actor: str,
        created_by_id: int | None,
        created_by_name: str,
        amount: Decimal | None = None,
        detail: str | None = None,
        commit: bool = False,
    ) -> AuditEvent:
        event = AuditEvent(
            tenant_id=tenant_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            amount=amount.quantize(Decimal("0.01")) if amount is not None else None,
            summary=summary[:300],
            detail=(detail or "").strip() or None,
            created_by_actor=created_by_actor,
            created_by_id=created_by_id,
            created_by_name=created_by_name,
        )
        self.db.add(event)
        if commit:
            self.db.commit()
            self.db.refresh(event)
        else:
            self.db.flush()
        return event

    def _to_out(self, row: AuditEvent) -> AuditEventOut:
        return AuditEventOut(
            id=row.id,
            tenant_id=row.tenant_id,
            action=row.action,
            entity_type=row.entity_type,
            entity_id=row.entity_id,
            amount=row.amount,
            summary=row.summary,
            detail=row.detail,
            created_by_name=row.created_by_name,
            created_by_actor=row.created_by_actor,
            created_at=row.created_at,
        )

    def list_events(
        self,
        tenant_id: int,
        *,
        page: int = 1,
        page_size: int = 50,
        action: str | None = None,
        q: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ) -> AuditPageOut:
        end = date_to or date.today()
        start = date_from or (end - timedelta(days=29))
        if end < start:
            start, end = end, start
        start_dt = datetime.combine(start, time.min, tzinfo=timezone.utc)
        end_dt = datetime.combine(end + timedelta(days=1), time.min, tzinfo=timezone.utc)

        filters = [
            AuditEvent.tenant_id == tenant_id,
            AuditEvent.created_at >= start_dt,
            AuditEvent.created_at < end_dt,
        ]
        if action:
            filters.append(AuditEvent.action == action)
        term = (q or "").strip()
        if term:
            filters.append(
                or_(
                    AuditEvent.summary.ilike(f"%{term}%"),
                    AuditEvent.detail.ilike(f"%{term}%"),
                    AuditEvent.created_by_name.ilike(f"%{term}%"),
                )
            )

        total = int(
            self.db.scalar(select(func.count()).select_from(AuditEvent).where(*filters)) or 0
        )
        page, page_size, pages = _page_meta(total, page, page_size)
        rows = list(
            self.db.scalars(
                select(AuditEvent)
                .where(*filters)
                .order_by(AuditEvent.id.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        return AuditPageOut(
            items=[self._to_out(r) for r in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    def summary(
        self,
        tenant_id: int,
        *,
        date_from: date | None = None,
        date_to: date | None = None,
    ) -> AuditSummaryOut:
        end = date_to or date.today()
        start = date_from or (end - timedelta(days=29))
        if end < start:
            start, end = end, start
        start_dt = datetime.combine(start, time.min, tzinfo=timezone.utc)
        end_dt = datetime.combine(end + timedelta(days=1), time.min, tzinfo=timezone.utc)
        base = [
            AuditEvent.tenant_id == tenant_id,
            AuditEvent.created_at >= start_dt,
            AuditEvent.created_at < end_dt,
        ]

        def _count(action: str) -> int:
            return int(
                self.db.scalar(
                    select(func.count()).select_from(AuditEvent).where(*base, AuditEvent.action == action)
                )
                or 0
            )

        def _sum(action: str) -> Decimal:
            return _dec(
                self.db.scalar(
                    select(func.coalesce(func.sum(AuditEvent.amount), 0)).where(
                        *base, AuditEvent.action == action
                    )
                )
            )

        cancels_count = _count("sale_cancel")
        cancels_amount = _sum("sale_cancel")
        discounts_count = _count("sale_discount")
        discounts_amount = _sum("sale_discount")
        shift_diff_count = _count("shift_cash_diff")
        # abs sum of differences
        shift_rows = self.db.scalars(
            select(AuditEvent.amount).where(*base, AuditEvent.action == "shift_cash_diff")
        ).all()
        shift_diff_abs = sum((_dec(a).copy_abs() for a in shift_rows), Decimal("0"))
        events_total = int(
            self.db.scalar(select(func.count()).select_from(AuditEvent).where(*base)) or 0
        )

        return AuditSummaryOut(
            cancels_count=cancels_count,
            cancels_amount=cancels_amount.quantize(Decimal("0.01")),
            discounts_count=discounts_count,
            discounts_amount=discounts_amount.quantize(Decimal("0.01")),
            shift_diff_count=shift_diff_count,
            shift_diff_abs=shift_diff_abs.quantize(Decimal("0.01")),
            events_total=events_total,
        )
