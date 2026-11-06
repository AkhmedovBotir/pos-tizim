from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class PayrollProfile(Base):
    """Xodim (yoki egasi) uchun ish haqi / KPI sozlamasi.

    pay_mode:
      - salary      — faqat oylik (fixed_salary)
      - kpi         — faqat KPI (savdo % )
      - salary_kpi  — oylik + KPI
    """

    __tablename__ = "payroll_profiles"
    __table_args__ = (
        UniqueConstraint(
            "tenant_id",
            "subject_type",
            "employee_id",
            name="uq_payroll_profile_subject",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    # owner | employee
    subject_type: Mapped[str] = mapped_column(String(20), nullable=False, default="employee")
    employee_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    display_name: Mapped[str] = mapped_column(String(160), nullable=False)
    # salary | kpi | salary_kpi
    pay_mode: Mapped[str] = mapped_column(String(20), nullable=False, default="salary")
    fixed_salary: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    # Savdo summasidan foiz (masalan 2.5 = 2.5%)
    kpi_percent: Mapped[Decimal] = mapped_column(Numeric(8, 3), nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )
