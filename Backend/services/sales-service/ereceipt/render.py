"""Chek matnini termal qog‘oz kengligiga moslab yasash."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from ereceipt.defaults import chars_for_paper
from ereceipt.schemas import PreviewLine, PreviewOut, TextStatsOut, TicketItemOut, TicketOut


def text_stats(content: str, chars_per_line: int) -> TextStatsOut:
    length = len(content or "")
    width = max(1, chars_for_paper(58, chars_per_line))
    if length == 0:
        return TextStatsOut(
            length=0,
            chars_per_line=width,
            lines_needed=0,
            fits_one_line=True,
            overflow=0,
        )
    lines_needed = (length + width - 1) // width
    return TextStatsOut(
        length=length,
        chars_per_line=width,
        lines_needed=lines_needed,
        fits_one_line=length <= width,
        overflow=max(0, length - width),
    )


def _wrap(text: str, width: int) -> list[str]:
    text = (text or "").replace("\r\n", "\n").replace("\r", "\n")
    out: list[str] = []
    for para in text.split("\n"):
        if not para:
            out.append("")
            continue
        while len(para) > width:
            out.append(para[:width])
            para = para[width:]
        out.append(para)
    return out or [""]


def _align(text: str, width: int, align: str) -> str:
    text = text[:width]
    if align == "center":
        return text.center(width)
    if align == "right":
        return text.rjust(width)
    return text.ljust(width)


def _divider(style: str, width: int) -> str:
    ch = {"dash": "-", "equals": "=", "double": "=", "space": " "}.get(style or "dash", "-")
    if style == "double":
        return "=" * width
    return ch * width


def _money(v: Any) -> str:
    try:
        d = Decimal(str(v))
    except Exception:
        d = Decimal("0")
    return f"{d:,.2f}".replace(",", " ")


def _money_ticket(v: Any) -> str:
    """Qoshida uslubi: butun so‘m, minglik vergul."""
    try:
        d = Decimal(str(v).replace(" ", "").replace(",", ""))
    except Exception:
        d = Decimal("0")
    n = int(d.quantize(Decimal("1")))
    sign = "-" if n < 0 else ""
    s = str(abs(n))
    parts: list[str] = []
    while s:
        parts.append(s[-3:])
        s = s[:-3]
    return sign + ",".join(reversed(parts))


def build_ticket(
    ctx: dict[str, str],
    items: list[dict[str, Any]] | None,
    *,
    logo_url: str | None = None,
    logo_path: str | None = None,
    logo_width_percent: int = 40,
    header_lines: list[str] | None = None,
    footer_lines: list[str] | None = None,
    show_logo: bool = True,
    show_items: bool = True,
    show_totals: bool = True,
) -> TicketOut:
    """Qoshida POS chek strukturasi."""
    pay_raw = (ctx.get("payment_method") or "Naqd").lower()
    if "nasiya" in pay_raw or pay_raw == "credit":
        method = "credit"
        pay_label = "NASIYA"
        status = "NASIYA SAVDO"
    elif "karta" in pay_raw or pay_raw == "card":
        method = "card"
        pay_label = "Plastik karta"
        status = "TO'LANGAN"
    elif "aralash" in pay_raw or pay_raw == "mixed":
        method = "mixed"
        pay_label = "Aralash"
        status = "TO'LANGAN"
    else:
        method = "cash"
        pay_label = "Naqd pul"
        status = "TO'LANGAN"

    sale_id = ctx.get("sale_id") or "—"
    date = ctx.get("date") or ""
    time = ctx.get("time") or ""
    dt = f"{date} {time}".strip()

    shop = (ctx.get("store_name") or "DO'KON").strip().upper()
    seller = (ctx.get("cashier") or "Kassir").strip()
    cust_name = (ctx.get("customer_name") or "").strip()
    cust_phone = (ctx.get("customer_phone") or "").strip()
    customer_line = None
    if cust_name and cust_name not in ("—", "-", "Mijoz"):
        customer_line = f"Mijoz: {cust_name}"
        if cust_phone:
            customer_line += f" {cust_phone}"

    extra: list[str] = []
    for raw in header_lines or []:
        filled = _fill(raw, ctx).strip()
        if not filled:
            continue
        # Do‘kon nomi allaqachon title — takrorlamaslik
        if filled.upper() == shop or filled == ctx.get("store_name"):
            continue
        extra.append(filled)

    footers: list[str] = []
    for raw in footer_lines or []:
        filled = _fill(raw, ctx).strip()
        if filled:
            footers.append(filled)
    if not footers:
        footers = ["Xaridingiz uchun rahmat!"]

    ticket_items: list[TicketItemOut] = []
    for it in items or []:
        ticket_items.append(
            TicketItemOut(
                name=str(it.get("name") or ""),
                qty=str(it.get("qty") or ""),
                price=str(it.get("price") or _money_ticket(0)),
                total=str(it.get("total") or _money_ticket(0)),
            )
        )

    # Narxlarni ticket formatiga yaqinlashtirish (agar allaqachon formatlangan bo‘lsa qoldiramiz)
    def _maybe_reformat(s: str) -> str:
        try:
            return _money_ticket(s.replace(" ", "").replace(",", ""))
        except Exception:
            return s

    for ti in ticket_items:
        ti.price = _maybe_reformat(ti.price)
        ti.total = _maybe_reformat(ti.total)

    disc = ctx.get("discount") or "0.00"
    disc_show = None
    try:
        if Decimal(str(disc).replace(" ", "").replace(",", "")) > 0:
            disc_show = _maybe_reformat(disc)
    except Exception:
        pass

    cash = ctx.get("cash_amount") or "0"
    card = ctx.get("card_amount") or "0"
    change = ctx.get("change_amount") or "0"

    def _nz(s: str) -> str | None:
        try:
            if Decimal(str(s).replace(" ", "").replace(",", "")) > 0:
                return _maybe_reformat(s)
        except Exception:
            return None
        return None

    return TicketOut(
        check_label=f"Chek #{sale_id}",
        datetime=dt,
        shop_name=shop,
        seller_name=seller,
        customer_line=customer_line,
        logo_url=logo_url if show_logo else None,
        logo_path=logo_path if show_logo else None,
        logo_width_percent=logo_width_percent,
        header_extra=extra,
        items=ticket_items if show_items else [],
        total=_maybe_reformat(ctx.get("total") or "0"),
        payment_method=method,
        payment_label=pay_label,
        cash_amount=_nz(cash) if method in ("cash", "mixed") else None,
        card_amount=_nz(card) if method in ("card", "mixed") else None,
        change_amount=_nz(change),
        discount=disc_show,
        status_text=status,
        footer_lines=footers,
        show_items=show_items,
        show_totals=show_totals,
    )


def sample_context(store: dict[str, Any] | None = None) -> dict[str, str]:
    now = datetime.now(timezone.utc).astimezone()
    store = store or {}
    return {
        "store_name": str(store.get("name") or "Namuna do‘kon"),
        "store_phone": str(store.get("phone") or "+998 90 000 00 00"),
        "store_address": str(store.get("address") or "Namuna ko‘chasi 1"),
        "store_city": str(store.get("city") or "Toshkent"),
        "branch_name": str(store.get("branch_name") or "Asosiy"),
        "sale_id": "1001",
        "date": now.strftime("%d.%m.%Y"),
        "time": now.strftime("%H:%M"),
        "cashier": str(store.get("cashier") or "Kassir"),
        "payment_method": "Naqd",
        "customer_name": "Mijoz",
        "customer_phone": "+998 91 111 11 11",
        "subtotal": "150 000.00",
        "discount": "5 000.00",
        "total": "145 000.00",
        "cash_amount": "150 000.00",
        "card_amount": "0.00",
        "change_amount": "5 000.00",
    }


def context_from_sale(sale: Any, store: dict[str, Any], cashier: str) -> dict[str, str]:
    created = getattr(sale, "created_at", None) or datetime.now(timezone.utc)
    if created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    local = created.astimezone()
    pay_map = {
        "cash": "Naqd",
        "card": "Karta",
        "mixed": "Aralash",
        "credit": "Nasiya",
    }
    method = pay_map.get(getattr(sale, "payment_method", ""), getattr(sale, "payment_method", "") or "—")
    return {
        "store_name": str(store.get("name") or "Do‘kon"),
        "store_phone": str(store.get("phone") or ""),
        "store_address": str(store.get("address") or ""),
        "store_city": str(store.get("city") or ""),
        "branch_name": str(store.get("branch_name") or ""),
        "sale_id": str(sale.id),
        "date": local.strftime("%d.%m.%Y"),
        "time": local.strftime("%H:%M"),
        "cashier": cashier or getattr(sale, "sold_by_name", "") or "—",
        "payment_method": method,
        "customer_name": getattr(sale, "customer_name", None) or "—",
        "customer_phone": str(store.get("customer_phone") or ""),
        "subtotal": _money(sale.subtotal),
        "discount": _money(sale.discount),
        "total": _money(sale.total),
        "cash_amount": _money(getattr(sale, "cash_amount", 0)),
        "card_amount": _money(getattr(sale, "card_amount", 0)),
        "change_amount": _money(getattr(sale, "change_amount", 0)),
    }


def _fill(template: str, ctx: dict[str, str]) -> str:
    out = template or ""
    for key, val in ctx.items():
        out = out.replace("{{" + key + "}}", val)
    return out


def _sample_items() -> list[dict[str, Any]]:
    return [
        {"name": "Non", "qty": "2", "price": "5 000.00", "total": "10 000.00"},
        {"name": "Sut 1L", "qty": "1", "price": "12 000.00", "total": "12 000.00"},
        {"name": "English Tea Premium Pack", "qty": "1", "price": "45 000.00", "total": "45 000.00"},
    ]


def _sale_items(sale: Any) -> list[dict[str, Any]]:
    rows = []
    for ln in getattr(sale, "lines", None) or []:
        rows.append(
            {
                "name": ln.product_name,
                "qty": str(ln.qty).rstrip("0").rstrip(".") if "." in str(ln.qty) else str(ln.qty),
                "price": _money(ln.unit_price),
                "total": _money(ln.line_total),
            }
        )
    return rows


META_LABELS = {
    "sale_id": "Chek",
    "date": "Sana",
    "time": "Vaqt",
    "cashier": "Kassir",
    "branch": "Filial",
    "payment": "To‘lov",
    "customer": "Mijoz",
}


def render_preview(
    *,
    blocks: list[dict[str, Any]],
    paper_width_mm: int,
    chars_per_line: int,
    logo_url: str | None,
    logo_path: str | None = None,
    logo_width_percent: int = 40,
    ctx: dict[str, str],
    items: list[dict[str, Any]] | None = None,
    header_lines: list[str] | None = None,
    footer_lines: list[str] | None = None,
    show_logo: bool = True,
    show_items: bool = True,
    show_totals: bool = True,
) -> PreviewOut:
    width = chars_for_paper(paper_width_mm, chars_per_line)
    lines: list[PreviewLine] = []
    items = items if items is not None else _sample_items()

    for block in blocks or []:
        btype = block.get("type") or "text"
        align = block.get("align") or "left"
        bold = bool(block.get("bold"))
        size = block.get("size") or "md"

        if btype == "logo":
            if logo_url:
                lines.append(
                    PreviewLine(
                        text="",
                        kind="logo",
                        align="center",
                        logo_url=logo_url,
                        logo_width_percent=logo_width_percent,
                    )
                )
            continue

        if btype == "divider":
            lines.append(
                PreviewLine(
                    text=_divider(str(block.get("style") or "dash"), width),
                    kind="divider",
                    align="left",
                    size="sm",
                )
            )
            continue

        if btype == "text":
            filled = _fill(str(block.get("content") or ""), ctx)
            for part in _wrap(filled, width):
                lines.append(
                    PreviewLine(
                        text=_align(part, width, align),
                        align=align,
                        bold=bold,
                        size=size,
                        kind="text",
                    )
                )
            continue

        if btype == "meta":
            fields = block.get("fields") or ["sale_id", "date", "cashier"]
            meta_align = align or "left"
            meta_bold = bold
            meta_size = size or "sm"
            mapping = {
                "sale_id": ("Chek", ctx.get("sale_id", "")),
                "date": ("Sana", ctx.get("date", "")),
                "time": ("Vaqt", ctx.get("time", "")),
                "cashier": ("Kassir", ctx.get("cashier", "")),
                "branch": ("Filial", ctx.get("branch_name", "")),
                "payment": ("To‘lov", ctx.get("payment_method", "")),
                "customer": ("Mijoz", ctx.get("customer_name", "")),
            }
            for f in fields:
                label, val = mapping.get(f, (f, ""))
                if not val or val == "—":
                    continue
                row = f"{label}: {val}"
                for part in _wrap(row, width):
                    lines.append(
                        PreviewLine(
                            text=_align(part, width, meta_align),
                            align=meta_align,
                            bold=meta_bold,
                            size=meta_size,
                            kind="text",
                        )
                    )
            continue

        if btype == "items":
            item_fields = block.get("fields") or ["header", "qty", "price", "total"]
            show_header = "header" in item_fields
            show_qty = "qty" in item_fields
            show_price = "price" in item_fields
            show_total = "total" in item_fields
            if show_header:
                left = "Mahsulot"
                right = "Jami" if show_total else ""
                if right:
                    header = _align(left, width - 14, "left") + _align(right, 14, "right")
                else:
                    header = _align(left, width, "left")
                lines.append(PreviewLine(text=header[:width], bold=True, size="sm", kind="text"))
                lines.append(
                    PreviewLine(text=_divider("dash", width), kind="divider", size="sm")
                )
            for it in items:
                name = str(it.get("name") or "")
                qty = str(it.get("qty") or "")
                price = str(it.get("price") or "")
                total = str(it.get("total") or "")
                title = f"{name} x{qty}" if show_qty else name
                right_w = 14 if show_total else 0
                left_w = max(8, width - right_w) if right_w else width
                for i, part in enumerate(_wrap(title, left_w)):
                    if i == 0 and show_total:
                        row = _align(part, left_w, "left") + _align(total, right_w, "right")
                    else:
                        row = _align(part, width, "left")
                    lines.append(PreviewLine(text=row[:width], size="sm", kind="text"))
                if show_price:
                    price_line = f"  @ {price}"
                    lines.append(
                        PreviewLine(
                            text=_align(price_line, width, "left"),
                            size="sm",
                            kind="text",
                        )
                    )
            continue

        if btype == "totals":
            total_fields = block.get("fields") or [
                "subtotal",
                "discount",
                "total",
                "cash",
                "card",
                "change",
                "payment",
            ]
            pairs_map = {
                "subtotal": ("Oraliq", ctx.get("subtotal", "")),
                "discount": ("Chegirma", ctx.get("discount", "")),
                "total": ("JAMI", ctx.get("total", "")),
                "cash": ("Naqd", ctx.get("cash_amount", "")),
                "card": ("Karta", ctx.get("card_amount", "")),
                "change": ("Qaytim", ctx.get("change_amount", "")),
                "payment": ("To‘lov", ctx.get("payment_method", "")),
            }
            zeroish = {"0.00", "0", "0 00", ""}
            for key in total_fields:
                pair = pairs_map.get(key)
                if not pair:
                    continue
                label, val = pair
                if key in {"discount", "cash", "card", "change"} and (
                    not val or val in zeroish
                ):
                    continue
                if not val and key != "total":
                    continue
                row = _align(label, width - 14, "left") + _align(str(val), 14, "right")
                lines.append(
                    PreviewLine(
                        text=row[:width],
                        bold=key == "total",
                        size="md" if key == "total" else "sm",
                        kind="text",
                    )
                )
            continue

    # ~3.5 mm per line for thermal estimate
    approx = round(len(lines) * 3.5 + 12, 1)
    plain = "\n".join(ln.text for ln in lines if ln.kind != "logo")
    ticket = build_ticket(
        ctx,
        items,
        logo_url=logo_url,
        logo_path=logo_path,
        logo_width_percent=logo_width_percent,
        header_lines=header_lines,
        footer_lines=footer_lines,
        show_logo=show_logo,
        show_items=show_items,
        show_totals=show_totals,
    )
    return PreviewOut(
        paper_width_mm=paper_width_mm,
        chars_per_line=width,
        line_count=len(lines),
        approx_height_mm=approx,
        lines=lines,
        plain_text=plain,
        sample_context=ctx,
        ticket=ticket,
    )
