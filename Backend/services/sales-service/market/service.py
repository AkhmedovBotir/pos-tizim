import re
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from market.deps import StoreActor
from market.inventory_client import consume_market_stock, list_market_stock
from market.models import MarketSettings
from market.schemas import (
    MarketOrderCreate,
    MarketOrderOut,
    MarketProductOut,
    MarketPublicOut,
    MarketSettingsOut,
    MarketSettingsUpdate,
    MarketTemplateInfo,
)
from reservations.models import Reservation, ReservationLine
from reservations.service import ReservationService

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")

# Lotin / kirill / o‘zbek maxsus harflar → slug
_TRANSLIT = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "yo",
    "ж": "j", "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m",
    "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u",
    "ф": "f", "х": "x", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "sh", "ъ": "",
    "ы": "i", "ь": "", "э": "e", "ю": "yu", "я": "ya",
    "ў": "o", "қ": "q", "ғ": "g", "ҳ": "h",
    "ә": "a", "ө": "o", "ү": "u", "ң": "ng",
    "ʻ": "", "'": "", "ʼ": "", "`": "", "´": "",
    "o‘": "o", "g‘": "g", "o'": "o", "g'": "g",
    "‘": "", "’": "",
}

TEMPLATES: list[MarketTemplateInfo] = [
    MarketTemplateInfo(
        id="classic",
        name="Klassik",
        description="Oq fon, kartochkali vitrina — oddiy do‘kon ko‘rinishi",
    ),
    MarketTemplateInfo(
        id="modern",
        name="Zamonaviy",
        description="Qorong‘u hero, katta mahsulot kartalari",
    ),
    MarketTemplateInfo(
        id="compact",
        name="Ixcham",
        description="Menyu uslubidagi zich ro‘yxat — tez buyurtma",
    ),
]


def _dec(value: object, default: str = "0") -> Decimal:
    if value is None:
        return Decimal(default)
    return Decimal(str(value))


def _normalize_slug(raw: str) -> str:
    slug = (raw or "").strip().lower().replace(" ", "-")
    slug = re.sub(r"[^a-z0-9-]", "", slug)
    slug = re.sub(r"-{2,}", "-", slug).strip("-")
    return slug


def _slugify_name(name: str) -> str:
    """Do‘kon nomidan slug (lotin/kirill)."""
    text = (name or "").strip().lower()
    # ikki belgilik o‘zbek apostroflar avval
    for src, dst in (("o‘", "o"), ("g‘", "g"), ("o'", "o"), ("g'", "g"), ("ў", "o"), ("ғ", "g")):
        text = text.replace(src, dst)
    out: list[str] = []
    for ch in text:
        if ch in _TRANSLIT:
            out.append(_TRANSLIT[ch])
        elif "a" <= ch <= "z" or "0" <= ch <= "9":
            out.append(ch)
        elif ch in (" ", "-", "_", ".", ","):
            out.append("-")
        else:
            mapped = _TRANSLIT.get(ch)
            if mapped is not None:
                out.append(mapped)
            else:
                out.append("-")
    slug = _normalize_slug("".join(out))
    return slug[:48] if slug else ""


class MarketService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def templates(self) -> list[MarketTemplateInfo]:
        return list(TEMPLATES)

    def get_or_create(self, tenant_id: int) -> MarketSettings:
        row = self.db.scalar(select(MarketSettings).where(MarketSettings.tenant_id == tenant_id))
        if row:
            return row
        row = MarketSettings(
            tenant_id=tenant_id,
            is_enabled=False,
            slug=None,
            template="classic",
            auto_confirm=False,
            show_stock_qty=False,
        )
        self.db.add(row)
        self.db.flush()
        return row

    def _to_out(self, row: MarketSettings) -> MarketSettingsOut:
        path = f"/m/{row.slug}" if row.slug else None
        return MarketSettingsOut(
            tenant_id=row.tenant_id,
            is_enabled=row.is_enabled,
            slug=row.slug,
            template=row.template,
            title=row.title,
            tagline=row.tagline,
            phone=row.phone,
            address=row.address,
            welcome_text=row.welcome_text,
            auto_confirm=row.auto_confirm,
            show_stock_qty=row.show_stock_qty,
            public_path=path,
            updated_at=row.updated_at,
        )

    def _is_slug_taken(self, slug: str, tenant_id: int) -> bool:
        other = self.db.scalar(
            select(MarketSettings).where(
                MarketSettings.slug == slug,
                MarketSettings.tenant_id != tenant_id,
            )
        )
        return other is not None

    def suggest_unique_slug(self, tenant_id: int, name: str) -> str:
        base = _slugify_name(name)
        if len(base) < 3:
            base = (base + "-market").strip("-") or "dokon-market"
        base = base[:48]
        candidate = base
        n = 2
        while self._is_slug_taken(candidate, tenant_id):
            suffix = f"-{n}"
            candidate = f"{base[: 48 - len(suffix)]}{suffix}"
            n += 1
            if n > 9999:
                candidate = f"dokon-{tenant_id}"
                break
        return candidate

    def ensure_slug_from_name(
        self, actor: StoreActor, *, force: bool = False
    ) -> MarketSettingsOut:
        """Slug yo‘q bo‘lsa (yoki force) — do‘kon nomidan unique slug yaratadi."""
        row = self.get_or_create(actor.tenant_id)
        name = (actor.tenant_name or "").strip() or f"dokon-{actor.tenant_id}"
        if row.slug and not force:
            if not row.title:
                row.title = name
                self.db.commit()
                self.db.refresh(row)
            return self._to_out(row)

        row.slug = self.suggest_unique_slug(actor.tenant_id, name)
        if not row.title:
            row.title = name
        self.db.commit()
        self.db.refresh(row)
        return self._to_out(row)

    def settings_out(self, actor: StoreActor) -> MarketSettingsOut:
        """Birinchi ochilishda do‘kon nomidan band bo‘lmagan slug yaratadi."""
        return self.ensure_slug_from_name(actor, force=False)

    def update_settings(
        self, actor: StoreActor, payload: MarketSettingsUpdate
    ) -> MarketSettingsOut:
        row = self.get_or_create(actor.tenant_id)
        data = payload.model_dump(exclude_unset=True)

        if "slug" in data:
            raw = data["slug"]
            if raw is None or str(raw).strip() == "":
                row.slug = None
            else:
                slug = _normalize_slug(str(raw))
                if len(slug) < 3:
                    raise HTTPException(status_code=400, detail="Slug kamida 3 belgi bo‘lsin")
                if not SLUG_RE.match(slug):
                    raise HTTPException(
                        status_code=400,
                        detail="Slug faqat lotin harf, raqam va tire (-) dan iborat",
                    )
                if self._is_slug_taken(slug, actor.tenant_id):
                    raise HTTPException(status_code=400, detail="Bu link band")
                row.slug = slug

        for key in (
            "is_enabled",
            "template",
            "title",
            "tagline",
            "phone",
            "address",
            "welcome_text",
            "auto_confirm",
            "show_stock_qty",
        ):
            if key in data and data[key] is not None:
                if key in ("title", "tagline", "phone", "address", "welcome_text"):
                    val = str(data[key]).strip() or None
                    setattr(row, key, val)
                else:
                    setattr(row, key, data[key])

        if row.is_enabled and not row.slug:
            raise HTTPException(
                status_code=400,
                detail="Marketni yoqish uchun avval slug (link) belgilang",
            )

        self.db.commit()
        self.db.refresh(row)
        return self._to_out(row)

    def _by_slug(self, slug: str) -> MarketSettings:
        slug = _normalize_slug(slug)
        row = self.db.scalar(select(MarketSettings).where(MarketSettings.slug == slug))
        if not row or not row.is_enabled:
            raise HTTPException(status_code=404, detail="Market topilmadi yoki o‘chirilgan")
        return row

    def public_store(self, slug: str, *, q: str | None = None) -> MarketPublicOut:
        row = self._by_slug(slug)
        items = list_market_stock(row.tenant_id, q=q)
        products: list[MarketProductOut] = []
        for it in items:
            products.append(
                MarketProductOut(
                    stock_item_id=int(it["id"]),
                    product_id=int(it["product_id"]),
                    name=str(it.get("product_name") or ""),
                    barcode=it.get("product_barcode"),
                    image_url=it.get("image_url"),
                    sell_price=_dec(it.get("sell_price")),
                    qty=_dec(it.get("qty")) if row.show_stock_qty else None,
                )
            )
        title = (row.title or "").strip() or f"Do‘kon #{row.tenant_id}"
        return MarketPublicOut(
            slug=row.slug or slug,
            title=title,
            tagline=row.tagline,
            phone=row.phone,
            address=row.address,
            welcome_text=row.welcome_text,
            template=row.template or "classic",
            show_stock_qty=row.show_stock_qty,
            products=products,
        )

    def place_order(self, slug: str, payload: MarketOrderCreate) -> MarketOrderOut:
        row = self._by_slug(slug)
        # Bron moduli sozlamasi
        rsvc = ReservationService(self.db)
        rsettings = rsvc.get_or_create_settings(row.tenant_id)
        if not rsettings.is_active:
            raise HTTPException(status_code=400, detail="Do‘kon hozircha buyurtma qabul qilmaydi")

        stock_items = {int(i["id"]): i for i in list_market_stock(row.tenant_id)}
        lines_out: list[ReservationLine] = []
        subtotal = Decimal("0")
        consume_lines: list[dict] = []

        for raw in payload.lines:
            sid = int(raw.stock_item_id)
            item = stock_items.get(sid)
            if not item:
                raise HTTPException(status_code=400, detail=f"Mahsulot mavjud emas (#{sid})")
            qty = _dec(raw.qty)
            avail = _dec(item.get("qty"))
            if qty > avail:
                raise HTTPException(
                    status_code=400,
                    detail=f"Yetarli emas: {item.get('product_name')} (bor: {avail})",
                )
            unit = _dec(item.get("sell_price")).quantize(Decimal("0.01"))
            line_total = (unit * qty).quantize(Decimal("0.01"))
            subtotal += line_total
            lines_out.append(
                ReservationLine(
                    stock_item_id=sid,
                    product_id=int(item["product_id"]),
                    product_name=str(item.get("product_name") or ""),
                    product_barcode=item.get("product_barcode"),
                    qty=qty,
                    unit_price=unit,
                    line_total=line_total,
                )
            )
            consume_lines.append({"stock_item_id": sid, "qty": str(qty)})

        name = payload.customer_name.strip()
        phone = (payload.customer_phone or "").strip() or None
        note_parts = ["Market buyurtma"]
        if payload.note and payload.note.strip():
            note_parts.append(payload.note.strip())

        deposit = Decimal("0")
        if rsettings.require_deposit:
            pct = _dec(rsettings.deposit_percent)
            if pct > 0:
                deposit = (subtotal * pct / Decimal("100")).quantize(Decimal("0.01"))

        status = "draft"
        stock_held = False
        hold_until = None
        confirmed_at = None

        if row.auto_confirm:
            consume_market_stock(
                row.tenant_id,
                consume_lines,
                reason=f"market:order:{row.slug}",
            )
            status = "held"
            stock_held = True
            hold_until = datetime.now(timezone.utc) + timedelta(
                hours=int(rsettings.default_hold_hours or 48)
            )
            confirmed_at = datetime.now(timezone.utc)

        reservation = Reservation(
            tenant_id=row.tenant_id,
            status=status,
            customer_id=None,
            customer_name=name,
            customer_phone=phone,
            subtotal=subtotal.quantize(Decimal("0.01")),
            deposit_amount=deposit,
            deposit_method=None,
            hold_until=hold_until,
            stock_held=stock_held,
            note=" | ".join(note_parts),
            created_by_actor="market",
            created_by_id=None,
            created_by_name="Online market",
            confirmed_at=confirmed_at,
        )
        self.db.add(reservation)
        self.db.flush()
        for line in lines_out:
            line.reservation_id = reservation.id
            self.db.add(line)
        self.db.commit()

        msg = (
            "Buyurtma qabul qilindi. Do‘kon tez orada bog‘lanadi."
            if status == "held"
            else "Buyurtma yuborildi. Do‘kon tasdiqlagach bronlanadi."
        )
        return MarketOrderOut(
            reservation_id=reservation.id,
            status=reservation.status,
            subtotal=reservation.subtotal,
            message=msg,
        )

    def check_slug(self, slug: str, tenant_id: int) -> dict:
        normalized = _normalize_slug(slug)
        if len(normalized) < 3 or not SLUG_RE.match(normalized):
            return {"slug": normalized, "available": False, "reason": "Noto‘g‘ri format"}
        taken = self.db.scalar(
            select(func.count())
            .select_from(MarketSettings)
            .where(MarketSettings.slug == normalized, MarketSettings.tenant_id != tenant_id)
        )
        return {
            "slug": normalized,
            "available": int(taken or 0) == 0,
            "reason": None if int(taken or 0) == 0 else "Band",
        }
