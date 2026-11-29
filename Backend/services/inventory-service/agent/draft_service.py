from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from math import ceil

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from agent.models import AgentStockDraft, AgentStockDraftLine
from agent.schemas import (
    AgentDraftLineOut,
    AgentDraftOut,
    AgentDraftPageOut,
    AgentDraftUpdate,
)
from stock.deps import StoreActor
from stock.schemas import ReceiptCreate, ReceiptLineIn
from stock.service import StockService


def _dec(v: object, default: str = "0") -> Decimal:
    if v is None:
        return Decimal(default)
    return Decimal(str(v))


class AgentDraftService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _to_out(self, row: AgentStockDraft) -> AgentDraftOut:
        return AgentDraftOut(
            id=row.id,
            tenant_id=row.tenant_id,
            branch_id=row.branch_id,
            status=row.status,
            input_mode=row.input_mode,
            telegram_user_id=row.telegram_user_id,
            telegram_chat_id=row.telegram_chat_id,
            telegram_username=row.telegram_username,
            note=row.note,
            raw_transcript=row.raw_transcript,
            created_at=row.created_at,
            reviewed_at=row.reviewed_at,
            reviewed_by_name=row.reviewed_by_name,
            receipt_id=row.receipt_id,
            lines=[
                AgentDraftLineOut(
                    id=ln.id,
                    product_id=ln.product_id,
                    product_name=ln.product_name,
                    product_barcode=ln.product_barcode,
                    qty=ln.qty,
                    buy_price=ln.buy_price,
                    sell_price=ln.sell_price,
                    sort_order=ln.sort_order,
                )
                for ln in (row.lines or [])
            ],
        )

    def _get(self, actor: StoreActor, draft_id: int) -> AgentStockDraft:
        row = self.db.scalar(
            select(AgentStockDraft)
            .options(selectinload(AgentStockDraft.lines))
            .where(
                AgentStockDraft.id == draft_id,
                AgentStockDraft.tenant_id == actor.tenant_id,
            )
        )
        if not row:
            raise HTTPException(status_code=404, detail="Draft topilmadi")
        branch_id = getattr(actor, "branch_id", 0) or 0
        if branch_id and int(row.branch_id or 0) not in (0, branch_id):
            raise HTTPException(status_code=404, detail="Draft topilmadi")
        return row

    def list_drafts(
        self,
        actor: StoreActor,
        *,
        page: int = 1,
        page_size: int = 25,
        status: str | None = None,
    ) -> AgentDraftPageOut:
        filters = [AgentStockDraft.tenant_id == actor.tenant_id]
        branch_id = getattr(actor, "branch_id", 0) or 0
        if branch_id:
            filters.append(AgentStockDraft.branch_id.in_([0, branch_id]))
        if status and status.strip().lower() not in ("all", "*"):
            filters.append(AgentStockDraft.status == status.strip().lower())

        total = int(
            self.db.scalar(select(func.count()).select_from(AgentStockDraft).where(*filters))
            or 0
        )
        pages = max(1, ceil(total / page_size)) if total else 1
        page = min(max(1, page), pages)
        rows = list(
            self.db.scalars(
                select(AgentStockDraft)
                .options(selectinload(AgentStockDraft.lines))
                .where(*filters)
                .order_by(AgentStockDraft.id.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        return AgentDraftPageOut(
            items=[self._to_out(r) for r in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    def get(self, actor: StoreActor, draft_id: int) -> AgentDraftOut:
        return self._to_out(self._get(actor, draft_id))

    def update(self, actor: StoreActor, draft_id: int, payload: AgentDraftUpdate) -> AgentDraftOut:
        row = self._get(actor, draft_id)
        if row.status != "pending":
            raise HTTPException(status_code=400, detail="Faqat pending draft tahrirlanadi")
        if payload.note is not None:
            row.note = (payload.note or "").strip() or None
        if payload.lines is not None:
            if not payload.lines:
                raise HTTPException(status_code=400, detail="Kamida 1 qator kerak")
            row.lines.clear()
            self.db.flush()
            for i, ln in enumerate(payload.lines):
                row.lines.append(
                    AgentStockDraftLine(
                        product_id=ln.product_id,
                        product_name=(ln.product_name or "").strip() or "Mahsulot",
                        product_barcode=(ln.product_barcode or None),
                        qty=_dec(ln.qty),
                        buy_price=_dec(ln.buy_price) if ln.buy_price is not None else None,
                        sell_price=_dec(ln.sell_price) if ln.sell_price is not None else None,
                        sort_order=ln.sort_order if ln.sort_order else i,
                    )
                )
        self.db.commit()
        return self.get(actor, draft_id)

    def reject(self, actor: StoreActor, draft_id: int) -> AgentDraftOut:
        row = self._get(actor, draft_id)
        if row.status != "pending":
            raise HTTPException(status_code=400, detail="Faqat pending draft bekor qilinadi")
        row.status = "rejected"
        row.reviewed_at = datetime.now(timezone.utc)
        row.reviewed_by_actor = actor.actor
        row.reviewed_by_id = actor.employee_id
        row.reviewed_by_name = actor.name
        self.db.commit()
        return self.get(actor, draft_id)

    def approve(self, actor: StoreActor, draft_id: int) -> AgentDraftOut:
        row = self._get(actor, draft_id)
        if row.status != "pending":
            raise HTTPException(status_code=400, detail="Faqat pending draft qabul qilinadi")
        if not row.lines:
            raise HTTPException(status_code=400, detail="Qatorlar bo‘sh")
        missing = [ln.product_name for ln in row.lines if not ln.product_id]
        if missing:
            raise HTTPException(
                status_code=400,
                detail="Mahsulot bog‘lanmagan: " + ", ".join(missing[:5]),
            )
        receipt = StockService(self.db).create_receipt(
            actor,
            ReceiptCreate(
                note=row.note or f"Agent bot kirim #{row.id}",
                lines=[
                    ReceiptLineIn(
                        product_id=int(ln.product_id),
                        qty=_dec(ln.qty),
                        buy_price=_dec(ln.buy_price) if ln.buy_price is not None else None,
                        sell_price=_dec(ln.sell_price) if ln.sell_price is not None else None,
                    )
                    for ln in row.lines
                ],
            ),
        )
        row.status = "approved"
        row.receipt_id = receipt.id
        row.reviewed_at = datetime.now(timezone.utc)
        row.reviewed_by_actor = actor.actor
        row.reviewed_by_id = actor.employee_id
        row.reviewed_by_name = actor.name
        self.db.commit()
        return self.get(actor, draft_id)

    def create_from_bot(
        self,
        *,
        tenant_id: int,
        branch_id: int,
        input_mode: str,
        telegram_user_id: str | None,
        telegram_chat_id: str | None,
        telegram_username: str | None,
        note: str | None,
        raw_transcript: str | None,
        lines: list[dict],
    ) -> AgentStockDraft:
        draft = AgentStockDraft(
            tenant_id=tenant_id,
            branch_id=branch_id or 0,
            status="pending",
            input_mode=input_mode if input_mode in ("voice", "text") else "text",
            telegram_user_id=telegram_user_id,
            telegram_chat_id=telegram_chat_id,
            telegram_username=telegram_username,
            note=(note or "").strip() or None,
            raw_transcript=(raw_transcript or "").strip() or None,
        )
        self.db.add(draft)
        self.db.flush()
        for i, ln in enumerate(lines):
            self.db.add(
                AgentStockDraftLine(
                    draft_id=draft.id,
                    product_id=ln.get("product_id"),
                    product_name=str(ln.get("product_name") or "Mahsulot")[:255],
                    product_barcode=(str(ln["product_barcode"])[:64] if ln.get("product_barcode") else None),
                    qty=_dec(ln.get("qty"), "1"),
                    buy_price=_dec(ln["buy_price"]) if ln.get("buy_price") is not None else None,
                    sell_price=_dec(ln["sell_price"]) if ln.get("sell_price") is not None else None,
                    sort_order=i,
                )
            )
        self.db.commit()
        self.db.refresh(draft)
        return draft
