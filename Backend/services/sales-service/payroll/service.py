from __future__ import annotations

from datetime import date, datetime, time, timezone
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from payroll.deps import StoreActor
from payroll.models import PayrollProfile
from payroll.schemas import (
    PayrollCalcOut,
    PayrollPersonRow,
    PayrollProfileOut,
    PayrollProfileUpdate,
    PayrollProfileUpsert,
)
from sales.models import Sale

ZERO = Decimal("0")


def _dec(v: object) -> Decimal:
    if v is None:
        return ZERO
    return Decimal(str(v))


class PayrollService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _to_out(self, row: PayrollProfile) -> PayrollProfileOut:
        return PayrollProfileOut.model_validate(row)

    def list_profiles(self, tenant_id: int, *, active_only: bool = False) -> list[PayrollProfileOut]:
        q = select(PayrollProfile).where(PayrollProfile.tenant_id == tenant_id)
        if active_only:
            q = q.where(PayrollProfile.is_active.is_(True))
        q = q.order_by(PayrollProfile.display_name.asc())
        rows = self.db.scalars(q).all()
        return [self._to_out(r) for r in rows]

    def _find(
        self,
        tenant_id: int,
        subject_type: str,
        employee_id: int | None,
    ) -> PayrollProfile | None:
        cond = [
            PayrollProfile.tenant_id == tenant_id,
            PayrollProfile.subject_type == subject_type,
        ]
        if subject_type == "owner" or employee_id is None:
            cond.append(PayrollProfile.employee_id.is_(None))
        else:
            cond.append(PayrollProfile.employee_id == employee_id)
        return self.db.scalar(select(PayrollProfile).where(*cond))

    def upsert(self, actor: StoreActor, payload: PayrollProfileUpsert) -> PayrollProfileOut:
        subject = payload.subject_type
        emp_id = None if subject == "owner" else payload.employee_id
        if subject == "employee" and emp_id is None:
            raise HTTPException(status_code=400, detail="Xodim ID majburiy")

        if payload.pay_mode == "salary" and payload.fixed_salary <= 0:
            raise HTTPException(status_code=400, detail="Oylik miqdorini kiriting")
        if payload.pay_mode == "kpi" and payload.kpi_percent <= 0:
            raise HTTPException(status_code=400, detail="KPI foizini kiriting")
        if payload.pay_mode == "salary_kpi" and (
            payload.fixed_salary <= 0 or payload.kpi_percent <= 0
        ):
            raise HTTPException(status_code=400, detail="Oylik va KPI foizini kiriting")

        existing = self._find(actor.tenant_id, subject, emp_id)
        if existing:
            existing.display_name = payload.display_name.strip()
            existing.pay_mode = payload.pay_mode
            existing.fixed_salary = payload.fixed_salary
            existing.kpi_percent = payload.kpi_percent
            existing.is_active = payload.is_active
            existing.note = payload.note
            self.db.commit()
            self.db.refresh(existing)
            return self._to_out(existing)

        row = PayrollProfile(
            tenant_id=actor.tenant_id,
            subject_type=subject,
            employee_id=emp_id,
            display_name=payload.display_name.strip(),
            pay_mode=payload.pay_mode,
            fixed_salary=payload.fixed_salary,
            kpi_percent=payload.kpi_percent,
            is_active=payload.is_active,
            note=payload.note,
        )
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return self._to_out(row)

    def update(
        self, actor: StoreActor, profile_id: int, payload: PayrollProfileUpdate
    ) -> PayrollProfileOut:
        row = self.db.scalar(
            select(PayrollProfile).where(
                PayrollProfile.id == profile_id,
                PayrollProfile.tenant_id == actor.tenant_id,
            )
        )
        if not row:
            raise HTTPException(status_code=404, detail="Profil topilmadi")
        data = payload.model_dump(exclude_unset=True)
        for k, v in data.items():
            setattr(row, k, v.strip() if isinstance(v, str) else v)
        self.db.commit()
        self.db.refresh(row)
        return self._to_out(row)

    def delete(self, actor: StoreActor, profile_id: int) -> None:
        row = self.db.scalar(
            select(PayrollProfile).where(
                PayrollProfile.id == profile_id,
                PayrollProfile.tenant_id == actor.tenant_id,
            )
        )
        if not row:
            raise HTTPException(status_code=404, detail="Profil topilmadi")
        self.db.delete(row)
        self.db.commit()

    def _period_bounds(self, date_from: date, date_to: date) -> tuple[datetime, datetime]:
        start = datetime.combine(date_from, time.min, tzinfo=timezone.utc)
        end = datetime.combine(date_to, time.max, tzinfo=timezone.utc)
        return start, end

    def _sales_by_person(
        self, tenant_id: int, date_from: date, date_to: date
    ) -> dict[tuple[str, int | None], tuple[int, Decimal, str]]:
        """(subject_type, employee_id) -> (count, total, name)."""
        start, end = self._period_bounds(date_from, date_to)
        rows = self.db.execute(
            select(
                Sale.sold_by_actor,
                Sale.sold_by_id,
                Sale.sold_by_name,
                func.count(Sale.id),
                func.coalesce(func.sum(Sale.total), 0),
            )
            .where(
                Sale.tenant_id == tenant_id,
                Sale.status == "completed",
                Sale.created_at >= start,
                Sale.created_at <= end,
            )
            .group_by(Sale.sold_by_actor, Sale.sold_by_id, Sale.sold_by_name)
        ).all()

        out: dict[tuple[str, int | None], tuple[int, Decimal, str]] = {}
        for actor, emp_id, name, cnt, total in rows:
            subject = "owner" if actor == "owner" or emp_id is None else "employee"
            key_emp = None if subject == "owner" else int(emp_id)
            key = (subject, key_emp)
            prev = out.get(key)
            if prev:
                out[key] = (prev[0] + int(cnt), prev[1] + _dec(total), prev[2] or str(name or ""))
            else:
                out[key] = (int(cnt), _dec(total), str(name or ("Egasi" if subject == "owner" else "Xodim")))
        return out

    @staticmethod
    def _compute_parts(
        pay_mode: str,
        fixed_salary: Decimal,
        kpi_percent: Decimal,
        sales_total: Decimal,
    ) -> tuple[Decimal, Decimal, Decimal]:
        salary_part = ZERO
        kpi_part = ZERO
        if pay_mode in {"salary", "salary_kpi"}:
            salary_part = _dec(fixed_salary)
        if pay_mode in {"kpi", "salary_kpi"}:
            kpi_part = (sales_total * _dec(kpi_percent) / Decimal("100")).quantize(
                Decimal("0.01")
            )
        return salary_part, kpi_part, salary_part + kpi_part

    def calculate(
        self,
        tenant_id: int,
        date_from: date,
        date_to: date,
    ) -> PayrollCalcOut:
        if date_to < date_from:
            raise HTTPException(status_code=400, detail="Sana oralig‘i noto‘g‘ri")

        profiles = self.db.scalars(
            select(PayrollProfile).where(
                PayrollProfile.tenant_id == tenant_id,
                PayrollProfile.is_active.is_(True),
            )
        ).all()
        sales_map = self._sales_by_person(tenant_id, date_from, date_to)

        people: list[PayrollPersonRow] = []
        seen: set[tuple[str, int | None]] = set()

        for p in profiles:
            key = (p.subject_type, p.employee_id if p.subject_type != "owner" else None)
            seen.add(key)
            cnt, total, _name = sales_map.get(key, (0, ZERO, p.display_name))
            salary_part, kpi_part, payout = self._compute_parts(
                p.pay_mode, p.fixed_salary, p.kpi_percent, total
            )
            people.append(
                PayrollPersonRow(
                    subject_type=p.subject_type,  # type: ignore[arg-type]
                    employee_id=p.employee_id,
                    display_name=p.display_name,
                    pay_mode=p.pay_mode,  # type: ignore[arg-type]
                    fixed_salary=p.fixed_salary,
                    kpi_percent=p.kpi_percent,
                    profile_id=p.id,
                    is_active=p.is_active,
                    sales_count=cnt,
                    sales_total=total,
                    salary_part=salary_part,
                    kpi_part=kpi_part,
                    payout_total=payout,
                    has_profile=True,
                )
            )

        # Savdosi bor, lekin profil yo‘q
        for key, (cnt, total, name) in sales_map.items():
            if key in seen:
                continue
            subject, emp_id = key
            people.append(
                PayrollPersonRow(
                    subject_type=subject,  # type: ignore[arg-type]
                    employee_id=emp_id,
                    display_name=name,
                    pay_mode=None,
                    fixed_salary=ZERO,
                    kpi_percent=ZERO,
                    profile_id=None,
                    is_active=False,
                    sales_count=cnt,
                    sales_total=total,
                    salary_part=ZERO,
                    kpi_part=ZERO,
                    payout_total=ZERO,
                    has_profile=False,
                )
            )

        people.sort(key=lambda r: r.display_name.lower())

        total_sales = sum((r.sales_total for r in people), ZERO)
        total_salary = sum((r.salary_part for r in people), ZERO)
        total_kpi = sum((r.kpi_part for r in people), ZERO)
        total_payout = sum((r.payout_total for r in people), ZERO)

        return PayrollCalcOut(
            date_from=date_from,
            date_to=date_to,
            people=people,
            total_sales=total_sales,
            total_salary=total_salary,
            total_kpi=total_kpi,
            total_payout=total_payout,
        )
