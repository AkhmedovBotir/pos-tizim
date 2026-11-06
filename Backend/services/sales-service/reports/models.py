from datetime import datetime, timezone
from decimal import Decimal
import uuid

from sqlalchemy import DateTime, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def gen_export_id() -> str:
    return f"EXP-{uuid.uuid4().hex[:8].upper()}"


class ReportExportRequest(Base):
    __tablename__ = "report_export_requests"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=gen_export_id)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    created_by_name: Mapped[str] = mapped_column(String(160), default="Kassir", nullable=False)
    scope: Mapped[str] = mapped_column(String(30), default="filtered", nullable=False)
    filters_summary: Mapped[str] = mapped_column(String(300), default="", nullable=False)
    filters_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)

    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)  # pending | processing | completed | failed
    total_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)

    file_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    file_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    download_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

