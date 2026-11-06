from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Boolean,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class StockItem(Base):
    """Filial ombori: mahsulot qoldig‘i + sotish narxi (branch_id=0 — legacy)."""

    __tablename__ = "stock_items"
    __table_args__ = (
        UniqueConstraint(
            "tenant_id", "branch_id", "product_id", name="uq_stock_tenant_branch_product"
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    branch_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False, default=0)
    product_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    product_name: Mapped[str] = mapped_column(Text, nullable=False)
    product_barcode: Mapped[str | None] = mapped_column(String(64), nullable=True)
    mxik_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), default=Decimal("0"), nullable=False)
    min_qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), default=Decimal("0"), nullable=False)
    sell_price: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0"), nullable=False)
    buy_price: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )


class StockReceipt(Base):
    """Kirim hujjati."""

    __tablename__ = "stock_receipts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    branch_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False, default=0)
    supplier_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    supplier_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_actor: Mapped[str] = mapped_column(String(20), nullable=False)
    created_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_by_name: Mapped[str] = mapped_column(String(200), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    lines: Mapped[list["StockReceiptLine"]] = relationship(
        "StockReceiptLine",
        back_populates="receipt",
        cascade="all, delete-orphan",
        order_by="StockReceiptLine.id",
    )


class StockReceiptLine(Base):
    __tablename__ = "stock_receipt_lines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    receipt_id: Mapped[int] = mapped_column(
        ForeignKey("stock_receipts.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    stock_item_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    product_id: Mapped[int] = mapped_column(Integer, nullable=False)
    product_name: Mapped[str] = mapped_column(Text, nullable=False)
    qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False)
    buy_price: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    sell_price: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)

    receipt: Mapped["StockReceipt"] = relationship("StockReceipt", back_populates="lines")


class StockAdjustment(Base):
    """Qo‘lda tuzatish (+/−)."""

    __tablename__ = "stock_adjustments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    branch_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False, default=0)
    stock_item_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    product_id: Mapped[int] = mapped_column(Integer, nullable=False)
    delta_qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_actor: Mapped[str] = mapped_column(String(20), nullable=False)
    created_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_by_name: Mapped[str] = mapped_column(String(200), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
