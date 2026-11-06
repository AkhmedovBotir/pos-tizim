from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from shifts.deps import StoreActor
from shifts.models import Shift, utc_now
from shifts.schemas import ShiftCloseRequest, ShiftOpenRequest


class ShiftService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _claim_legacy(self, actor: StoreActor) -> None:
        if not actor.branch_id or not actor.branch_is_main:
            return
        self.db.execute(
            update(Shift)
            .where(Shift.tenant_id == actor.tenant_id, Shift.branch_id == 0)
            .values(branch_id=actor.branch_id)
        )
        self.db.commit()

    def list_shifts(self, actor: StoreActor, limit: int = 50) -> list[Shift]:
        self._claim_legacy(actor)
        return list(
            self.db.scalars(
                select(Shift)
                .where(Shift.tenant_id == actor.tenant_id, Shift.branch_id == actor.branch_id)
                .order_by(Shift.id.desc())
                .limit(limit)
            ).all()
        )

    def get_current(self, actor: StoreActor) -> Shift | None:
        self._claim_legacy(actor)
        return self.db.scalar(
            select(Shift).where(
                Shift.tenant_id == actor.tenant_id,
                Shift.branch_id == actor.branch_id,
                Shift.status == "open",
            )
        )

    def get_shift(self, actor: StoreActor, shift_id: int) -> Shift:
        self._claim_legacy(actor)
        shift = self.db.scalar(
            select(Shift).where(
                Shift.id == shift_id,
                Shift.tenant_id == actor.tenant_id,
                Shift.branch_id == actor.branch_id,
            )
        )
        if not shift:
            raise HTTPException(status_code=404, detail="Smena topilmadi")
        return shift

    def open_shift(self, actor: StoreActor, payload: ShiftOpenRequest) -> Shift:
        current = self.get_current(actor)
        if current:
            raise HTTPException(
                status_code=400,
                detail="Allaqachon ochiq smena bor. Avval uni yoping.",
            )

        shift = Shift(
            tenant_id=actor.tenant_id,
            branch_id=actor.branch_id,
            opened_by_actor=actor.actor,
            opened_by_id=actor.employee_id,
            opened_by_name=actor.name,
            opening_cash=payload.opening_cash,
            note=(payload.note or "").strip() or None,
            status="open",
        )
        self.db.add(shift)
        self.db.commit()
        self.db.refresh(shift)
        return shift

    def close_shift(
        self,
        actor: StoreActor,
        shift_id: int,
        payload: ShiftCloseRequest,
    ) -> Shift:
        shift = self.get_shift(actor, shift_id)
        if shift.status != "open":
            raise HTTPException(status_code=400, detail="Smena allaqachon yopilgan")

        from sales.service import SaleService

        cash_sales = SaleService(self.db).shift_cash_total(actor.tenant_id, shift.id)
        expected = (Decimal(shift.opening_cash) + cash_sales).quantize(Decimal("0.01"))
        closing = Decimal(payload.closing_cash)
        difference = closing - expected

        shift.closing_cash = closing
        shift.expected_cash = expected
        shift.difference = difference
        shift.closed_by_actor = actor.actor
        shift.closed_by_id = actor.employee_id
        shift.closed_by_name = actor.name
        shift.closed_at = utc_now()
        shift.status = "closed"
        if payload.note is not None:
            note = payload.note.strip()
            shift.note = note or shift.note

        if difference != 0:
            from audit.service import AuditService

            AuditService(self.db).log(
                tenant_id=actor.tenant_id,
                action="shift_cash_diff",
                entity_type="shift",
                entity_id=shift.id,
                amount=difference,
                summary=f"Smena #{shift.id} naqd farqi: {difference} so‘m",
                detail=(
                    f"Kutilgan {expected}, yopilish {closing}, "
                    f"ochilish {shift.opening_cash}"
                ),
                created_by_actor=actor.actor,
                created_by_id=actor.employee_id,
                created_by_name=actor.name,
            )

        self.db.commit()
        self.db.refresh(shift)
        return shift
