from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from returns.deps import StoreActor
from returns.models import SaleReturn, SaleReturnLine
from returns.schemas import ReturnCreate, ReturnLineOut, ReturnOut
from sales.inventory_client import restore_stock
from sales.models import Sale, SaleLine
from sales.service import SaleService, _dec
from shifts.service import ShiftService


class ReturnService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _to_out(self, row: SaleReturn) -> ReturnOut:
        return ReturnOut(
            id=row.id,
            tenant_id=row.tenant_id,
            sale_id=row.sale_id,
            shift_id=row.shift_id,
            created_by_actor=row.created_by_actor,
            created_by_id=row.created_by_id,
            created_by_name=row.created_by_name,
            reason_type=row.reason_type,
            note=row.note,
            refund_method=row.refund_method,
            refund_amount=row.refund_amount,
            created_at=row.created_at,
            lines=[
                ReturnLineOut(
                    id=ln.id,
                    sale_line_id=ln.sale_line_id,
                    stock_item_id=ln.stock_item_id,
                    product_id=ln.product_id,
                    product_name=ln.product_name,
                    qty=ln.qty,
                    unit_price=ln.unit_price,
                    line_total=ln.line_total,
                )
                for ln in row.lines
            ],
        )

    def list_returns(self, tenant_id: int, *, limit: int = 50, sale_id: int | None = None) -> list[ReturnOut]:
        limit = min(100, max(1, limit))
        filters = [SaleReturn.tenant_id == tenant_id]
        if sale_id is not None:
            filters.append(SaleReturn.sale_id == sale_id)
        rows = list(
            self.db.scalars(
                select(SaleReturn)
                .options(selectinload(SaleReturn.lines))
                .where(*filters)
                .order_by(SaleReturn.id.desc())
                .limit(limit)
            ).unique().all()
        )
        return [self._to_out(r) for r in rows]

    def get_return(self, tenant_id: int, return_id: int) -> ReturnOut:
        row = self.db.scalar(
            select(SaleReturn)
            .options(selectinload(SaleReturn.lines))
            .where(SaleReturn.id == return_id, SaleReturn.tenant_id == tenant_id)
        )
        if not row:
            raise HTTPException(status_code=404, detail="Qaytarish topilmadi")
        return self._to_out(row)

    def create_return(self, actor: StoreActor, payload: ReturnCreate) -> ReturnOut:
        sale = self.db.scalar(
            select(Sale)
            .options(selectinload(Sale.lines))
            .where(Sale.id == payload.sale_id, Sale.tenant_id == actor.tenant_id)
        )
        if not sale:
            raise HTTPException(status_code=404, detail="Savdo topilmadi")
        if sale.status == "cancelled":
            raise HTTPException(status_code=400, detail="Bekor qilingan savdoni qaytarib bo‘lmaydi")

        line_by_id = {ln.id: ln for ln in sale.lines}
        sale_svc = SaleService(self.db)
        returned_map = sale_svc._returned_map(list(line_by_id.keys()))

        restore_lines: list[dict] = []
        prepared: list[tuple[SaleLine, Decimal]] = []
        refund_total = Decimal("0")

        seen: set[int] = set()
        for item in payload.lines:
            if item.sale_line_id in seen:
                raise HTTPException(status_code=400, detail="Bir xil qator ikki marta kiritilgan")
            seen.add(item.sale_line_id)

            sale_line = line_by_id.get(item.sale_line_id)
            if not sale_line:
                raise HTTPException(
                    status_code=400,
                    detail=f"Savdo qatori #{item.sale_line_id} topilmadi",
                )

            qty = _dec(item.qty)
            already = returned_map.get(sale_line.id, Decimal("0"))
            returnable = _dec(sale_line.qty) - already
            if qty > returnable:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"{sale_line.product_name}: qaytarish mumkin {returnable}, "
                        f"so‘ralgan {qty}"
                    ),
                )

            unit = _dec(sale_line.unit_price)
            line_total = (qty * unit).quantize(Decimal("0.01"))
            refund_total += line_total
            prepared.append((sale_line, qty))
            restore_lines.append(
                {
                    "stock_item_id": sale_line.stock_item_id,
                    "qty": str(qty),
                }
            )

        if refund_total <= 0:
            raise HTTPException(status_code=400, detail="Qaytarish summasi 0")

        restore_stock(
            actor.authorization,
            restore_lines,
            reason=f"return:sale:{sale.id}",
            branch_id=getattr(actor, "branch_id", None),
        )

        current_shift = ShiftService(self.db).get_current(actor)

        sale_return = SaleReturn(
            tenant_id=actor.tenant_id,
            sale_id=sale.id,
            shift_id=current_shift.id if current_shift else sale.shift_id,
            created_by_actor=actor.actor,
            created_by_id=actor.employee_id,
            created_by_name=actor.name,
            reason_type=payload.reason_type,
            note=(payload.note or "").strip() or None,
            refund_method=payload.refund_method,
            refund_amount=refund_total.quantize(Decimal("0.01")),
        )
        self.db.add(sale_return)
        self.db.flush()

        for sale_line, qty in prepared:
            unit = _dec(sale_line.unit_price)
            self.db.add(
                SaleReturnLine(
                    return_id=sale_return.id,
                    sale_line_id=sale_line.id,
                    stock_item_id=sale_line.stock_item_id,
                    product_id=sale_line.product_id,
                    product_name=sale_line.product_name,
                    qty=qty,
                    unit_price=unit,
                    line_total=(qty * unit).quantize(Decimal("0.01")),
                )
            )

        # Nasiya chekidan qaytarish — qarzdorlikni kamaytirish
        credit_amt = _dec(getattr(sale, "credit_amount", 0))
        customer_id = getattr(sale, "customer_id", None)
        if customer_id and credit_amt > 0:
            from credit.models import CreditEntry
            from credit.service import CreditService

            charged = _dec(
                self.db.scalar(
                    select(func.coalesce(func.sum(CreditEntry.amount), 0)).where(
                        CreditEntry.tenant_id == actor.tenant_id,
                        CreditEntry.sale_id == sale.id,
                        CreditEntry.entry_type == "charge",
                    )
                )
            )
            already_cut = _dec(
                self.db.scalar(
                    select(func.coalesce(func.sum(-CreditEntry.amount), 0)).where(
                        CreditEntry.tenant_id == actor.tenant_id,
                        CreditEntry.sale_id == sale.id,
                        CreditEntry.entry_type == "return",
                    )
                )
            )
            remaining_credit = max(Decimal("0"), charged - already_cut)
            debt_cut = min(refund_total, remaining_credit)
            if debt_cut > 0:
                # returns.deps.StoreActor → credit ga mos keladi
                from credit.deps import StoreActor as CreditActor

                credit_actor = CreditActor(
                    tenant_id=actor.tenant_id,
                    actor=actor.actor,
                    employee_id=actor.employee_id,
                    name=actor.name,
                    phone=actor.phone,
                    modules=actor.modules,
                    authorization=actor.authorization,
                )
                CreditService(self.db).add_return_credit(
                    credit_actor,
                    customer_id=int(customer_id),
                    amount=debt_cut,
                    sale_id=sale.id,
                    return_id=sale_return.id,
                    shift_id=sale_return.shift_id,
                )

        sale_svc.refresh_sale_status(sale)
        self.db.commit()
        return self.get_return(actor.tenant_id, sale_return.id)
