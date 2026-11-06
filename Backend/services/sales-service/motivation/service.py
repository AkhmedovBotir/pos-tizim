from __future__ import annotations

from datetime import date, datetime, time, timezone
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from motivation.deps import StoreActor
from motivation.models import MotivationSettings
from motivation.schemas import (
    LevelName,
    MotivationLeaderboardOut,
    MotivationMeOut,
    MotivationPersonRow,
    MotivationSettingsOut,
    MotivationSettingsUpdate,
    SortBy,
)
from sales.models import Sale

ZERO = Decimal("0")
HUNDRED_K = Decimal("100000")


def _dec(v: object) -> Decimal:
    if v is None:
        return ZERO
    return Decimal(str(v))


def _pct(current: Decimal, goal: Decimal) -> Decimal:
    if goal <= 0:
        return ZERO
    return min(Decimal("100"), (current / goal * Decimal("100")).quantize(Decimal("0.1")))


class MotivationService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def ensure_settings(self, tenant_id: int) -> MotivationSettings:
        row = self.db.scalar(
            select(MotivationSettings).where(MotivationSettings.tenant_id == tenant_id)
        )
        if row:
            return row
        try:
            row = MotivationSettings(tenant_id=tenant_id)
            self.db.add(row)
            self.db.commit()
            self.db.refresh(row)
            return row
        except IntegrityError:
            self.db.rollback()
            existing = self.db.scalar(
                select(MotivationSettings).where(MotivationSettings.tenant_id == tenant_id)
            )
            if existing:
                return existing
            raise

    def get_settings(self, tenant_id: int) -> MotivationSettingsOut:
        return MotivationSettingsOut.model_validate(self.ensure_settings(tenant_id))

    def update_settings(
        self, actor: StoreActor, payload: MotivationSettingsUpdate
    ) -> MotivationSettingsOut:
        row = self.ensure_settings(actor.tenant_id)
        data = payload.model_dump(exclude_unset=True)
        for k, v in data.items():
            setattr(row, k, v.strip() if isinstance(v, str) and v is not None else v)
        # Daraja tartibi
        levels = [
            _dec(row.level_bronze),
            _dec(row.level_silver),
            _dec(row.level_gold),
            _dec(row.level_platinum),
        ]
        if levels != sorted(levels):
            raise HTTPException(
                status_code=400,
                detail="Darajalar o‘sish tartibida bo‘lsin (bronza < kumush < oltin < platina)",
            )
        self.db.commit()
        self.db.refresh(row)
        return MotivationSettingsOut.model_validate(row)

    def _period_bounds(self, date_from: date, date_to: date) -> tuple[datetime, datetime]:
        start = datetime.combine(date_from, time.min, tzinfo=timezone.utc)
        end = datetime.combine(date_to, time.max, tzinfo=timezone.utc)
        return start, end

    def _sales_sum(
        self, tenant_id: int, date_from: date, date_to: date, *, actor: str | None = None, emp_id: int | None = None
    ) -> Decimal:
        start, end = self._period_bounds(date_from, date_to)
        filters = [
            Sale.tenant_id == tenant_id,
            Sale.status == "completed",
            Sale.created_at >= start,
            Sale.created_at <= end,
        ]
        if actor == "owner":
            filters.append(Sale.sold_by_actor == "owner")
        elif actor == "employee" and emp_id is not None:
            filters.append(Sale.sold_by_actor == "employee")
            filters.append(Sale.sold_by_id == emp_id)
        total = self.db.scalar(select(func.coalesce(func.sum(Sale.total), 0)).where(*filters))
        return _dec(total)

    def _sales_by_person(
        self, tenant_id: int, date_from: date, date_to: date
    ) -> dict[tuple[str, int | None], tuple[int, Decimal, str]]:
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
        for sold_actor, emp_id, name, cnt, total in rows:
            subject = "owner" if sold_actor == "owner" or emp_id is None else "employee"
            key_emp = None if subject == "owner" else int(emp_id)
            key = (subject, key_emp)
            prev = out.get(key)
            if prev:
                out[key] = (
                    prev[0] + int(cnt),
                    prev[1] + _dec(total),
                    prev[2] or str(name or ""),
                )
            else:
                out[key] = (
                    int(cnt),
                    _dec(total),
                    str(name or ("Egasi" if subject == "owner" else "Xodim")),
                )
        return out

    def _calc_points(
        self, settings: MotivationSettings, sales_count: int, sales_total: Decimal
    ) -> Decimal:
        per_sale = _dec(settings.points_per_sale) * Decimal(sales_count)
        per_money = (_dec(settings.points_per_100k) * sales_total / HUNDRED_K).quantize(
            Decimal("0.01")
        )
        return (per_sale + per_money).quantize(Decimal("0.01"))

    def _level(self, settings: MotivationSettings, points: Decimal) -> LevelName:
        if points >= _dec(settings.level_platinum):
            return "platinum"
        if points >= _dec(settings.level_gold):
            return "gold"
        if points >= _dec(settings.level_silver):
            return "silver"
        if points >= _dec(settings.level_bronze):
            return "bronze"
        return "none"

    def _is_me(self, actor: StoreActor, subject: str, emp_id: int | None) -> bool:
        if actor.actor == "owner":
            return subject == "owner"
        return subject == "employee" and emp_id == actor.employee_id

    def leaderboard(
        self,
        actor: StoreActor,
        date_from: date,
        date_to: date,
        sort_by: SortBy = "points",
    ) -> MotivationLeaderboardOut:
        if date_to < date_from:
            raise HTTPException(status_code=400, detail="Sana oralig‘i noto‘g‘ri")

        settings_row = self.ensure_settings(actor.tenant_id)
        sales_map = self._sales_by_person(actor.tenant_id, date_from, date_to)

        people: list[MotivationPersonRow] = []
        for (subject, emp_id), (cnt, total, name) in sales_map.items():
            points = self._calc_points(settings_row, cnt, total)
            people.append(
                MotivationPersonRow(
                    rank=0,
                    subject_type=subject,  # type: ignore[arg-type]
                    employee_id=emp_id,
                    display_name=name,
                    sales_count=cnt,
                    sales_total=total,
                    points=points,
                    level=self._level(settings_row, points),
                    is_me=self._is_me(actor, subject, emp_id),
                )
            )

        if sort_by == "sales":
            people.sort(key=lambda r: (-r.sales_total, -r.points, r.display_name.lower()))
        elif sort_by == "count":
            people.sort(key=lambda r: (-r.sales_count, -r.sales_total, r.display_name.lower()))
        else:
            people.sort(key=lambda r: (-r.points, -r.sales_total, r.display_name.lower()))

        my_rank: int | None = None
        for i, row in enumerate(people, start=1):
            row.rank = i
            if row.is_me:
                my_rank = i

        total_sales = sum((r.sales_total for r in people), ZERO)
        total_count = sum(r.sales_count for r in people)

        return MotivationLeaderboardOut(
            date_from=date_from,
            date_to=date_to,
            sort_by=sort_by,
            settings=MotivationSettingsOut.model_validate(settings_row),
            people=people,
            total_sales=total_sales,
            total_count=total_count,
            my_rank=my_rank,
        )

    def me(self, actor: StoreActor, date_from: date, date_to: date) -> MotivationMeOut:
        board = self.leaderboard(actor, date_from, date_to, sort_by="points")
        person = next((p for p in board.people if p.is_me), None)

        today = date.today()
        month_start = today.replace(day=1)
        subject = "owner" if actor.actor == "owner" else "employee"
        emp_id = None if subject == "owner" else actor.employee_id

        today_sales = self._sales_sum(
            actor.tenant_id, today, today, actor=subject, emp_id=emp_id
        )
        month_sales = self._sales_sum(
            actor.tenant_id, month_start, today, actor=subject, emp_id=emp_id
        )
        settings = board.settings

        return MotivationMeOut(
            date_from=date_from,
            date_to=date_to,
            person=person,
            settings=settings,
            today_sales=today_sales,
            month_sales=month_sales,
            daily_goal=settings.daily_goal,
            monthly_goal=settings.monthly_goal,
            daily_progress_pct=_pct(today_sales, settings.daily_goal),
            monthly_progress_pct=_pct(month_sales, settings.monthly_goal),
        )
