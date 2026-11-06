from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class SaleReturn(Base):
    __tablename__ = "sale_returns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    sale_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    shift_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    created_by_actor: Mapped[str] = mapped_column(String(20), nullable=False)
    created_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_by_name: Mapped[str] = mapped_column(String(160), nullable=False)

    reason_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="other"
    )  # defective|wrong|warranty|other
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    refund_method: Mapped[str] = mapped_column(String(20), nullable=False)  # cash|card|mixed
    refund_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    lines: Mapped[list["SaleReturnLine"]] = relationship(
        "SaleReturnLine",
        back_populates="sale_return",
        cascade="all, delete-orphan",
        order_by="SaleReturnLine.id",
    )


class SaleReturnLine(Base):
    __tablename__ = "sale_return_lines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    return_id: Mapped[int] = mapped_column(
        ForeignKey("sale_returns.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    sale_line_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    stock_item_id: Mapped[int] = mapped_column(Integer, nullable=False)
    product_id: Mapped[int] = mapped_column(Integer, nullable=False)
    product_name: Mapped[str] = mapped_column(Text, nullable=False)
    qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    line_total: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)

    sale_return: Mapped["SaleReturn"] = relationship("SaleReturn", back_populates="lines")
