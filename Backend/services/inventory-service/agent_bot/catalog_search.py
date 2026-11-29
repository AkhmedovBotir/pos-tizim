"""Ovoz/matn mahsulot nomini katalog/omborga moslash (fuzzy)."""

from __future__ import annotations

import re
from difflib import SequenceMatcher
from typing import Any

import httpx
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from core.config import settings

_STOP = {
    "litrli",
    "litrlik",
    "litrligi",
    "litr",
    "liter",
    "l",
    "ml",
    "dona",
    "ta",
    "lik",
    "likdan",
    "dan",
    "ning",
    "va",
    "uchun",
    "berildi",
    "berdi",
    "berinda",
    "oldim",
    "keldi",
    "qadoq",
    "qadoqli",
    "ichimlik",
    "ichimliklar",
    "alkogolsiz",
}

_BRAND_ALIASES = (
    (re.compile(r"\bcoca[\s\-]*cola\b", re.I), "cocacola"),
    (re.compile(r"\bкока[\s\-]*кола\b", re.I), "cocacola"),
    (re.compile(r"\bpepsi[\s\-]*cola\b", re.I), "pepsi"),
)


def _norm(text: str) -> str:
    s = (text or "").lower().strip()
    s = s.replace("ё", "е").replace("ʻ", "'").replace("’", "'").replace("`", "'")
    s = s.replace(",", ".")
    for rx, rep in _BRAND_ALIASES:
        s = rx.sub(rep, s)
    s = re.sub(r"[^\w\s.]", " ", s, flags=re.UNICODE)
    return re.sub(r"\s+", " ", s).strip()


def _tokens(text: str, *, keep_stop: bool = False) -> list[str]:
    out: list[str] = []
    for t in _norm(text).split():
        if not keep_stop and t in _STOP:
            continue
        if len(t) == 1 and not t.isdigit():
            continue
        out.append(t)
    return out


def _volume_keys(text: str) -> set[str]:
    keys: set[str] = set()
    for m in re.finditer(r"\b(\d+)[.,](\d+)\b", _norm(text)):
        a, b = m.group(1), m.group(2).rstrip("0") or "0"
        keys.add(f"{a}.{b}")
        keys.add(f"{a}{b}")
    return keys


def _search_terms(spoken: str) -> list[str]:
    toks = _tokens(spoken)
    terms: list[str] = []
    if any(t == "cocacola" for t in toks):
        terms.extend(["coca", "coca-cola"])
    brandish = [t for t in toks if not re.fullmatch(r"\d+(?:\.\d+)?", t)]
    vols = list(_volume_keys(spoken))
    if brandish:
        terms.append(brandish[0])
        if vols:
            terms.append(f"{brandish[0]} {vols[0]}")
        if len(brandish) >= 2:
            terms.append(" ".join(brandish[:2]))
    joined = " ".join(toks)
    if joined:
        terms.append(joined)
    seen: set[str] = set()
    out: list[str] = []
    for t in terms:
        t = t.strip()
        if len(t) < 2 or t in seen:
            continue
        seen.add(t)
        out.append(t)
    return out[:4]


def _score(spoken: str, name: str, *, barcode: str | None = None) -> float:
    spoken_n = _norm(spoken)
    if barcode and barcode.strip().lower() == spoken.strip().lower():
        return 1.0
    spoken_toks = set(_tokens(spoken))
    spoken_vol = _volume_keys(spoken)
    name_n = _norm(name)
    name_toks = set(_tokens(name, keep_stop=True))
    seq = SequenceMatcher(None, spoken_n, name_n).ratio()
    if spoken_toks:
        inter = set(spoken_toks)
        # brend alias
        if "cocacola" in spoken_toks and ("coca" in name_n or "cola" in name_n):
            inter.add("cocacola")
        recall = len(inter & (name_toks | {"cocacola"} if "cocacola" in inter else name_toks)) / max(
            1, len(spoken_toks)
        )
        # oddiyroq: nechta spoken token name ichida
        hit = sum(1 for t in spoken_toks if t in name_n or (t == "cocacola" and "coca" in name_n))
        recall = max(recall, hit / max(1, len(spoken_toks)))
    else:
        recall = 0.0
    vol_bonus = 0.15 if spoken_vol and (spoken_vol & _volume_keys(name)) else 0.0
    score = 0.45 * seq + 0.40 * recall + vol_bonus
    if any(len(t) >= 4 and t in name_n for t in spoken_toks):
        score += 0.08
    return min(score, 1.0)


def _score_product(spoken: str, product: dict) -> float:
    best = 0.0
    for key in ("name", "name_uz", "name_ru", "brand", "product_name"):
        val = product.get(key)
        if isinstance(val, str) and val.strip():
            best = max(
                best,
                _score(spoken, val, barcode=str(product.get("barcode") or product.get("product_barcode") or "")),
            )
    return best


def _fetch_catalog(q: str, *, page_size: int = 20) -> list[dict]:
    url = f"{settings.catalog_service_url.rstrip('/')}/products"
    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.get(
                url,
                params={"page": 1, "page_size": page_size, "q": q},
                headers={"X-Internal-Key": settings.internal_api_key},
            )
    except Exception:
        return []
    if resp.status_code >= 400:
        return []
    data = resp.json()
    items = data.get("items") if isinstance(data, dict) else None
    return [it for it in items if isinstance(it, dict)] if isinstance(items, list) else []


def _search_stock(
    db: Session,
    *,
    tenant_id: int,
    branch_id: int,
    spoken: str,
) -> list[dict]:
    from stock.models import StockItem

    terms = _search_terms(spoken)
    if not terms:
        return []
    filters = [
        StockItem.tenant_id == tenant_id,
        StockItem.is_active.is_(True),
    ]
    if branch_id:
        filters.append(StockItem.branch_id.in_([0, branch_id]))
    like_filters = []
    for t in terms[:3]:
        like = f"%{t}%"
        like_filters.append(StockItem.product_name.ilike(like))
        like_filters.append(StockItem.product_barcode.ilike(like))
    rows = list(
        db.scalars(
            select(StockItem)
            .where(*filters, or_(*like_filters))
            .order_by(StockItem.id.desc())
            .limit(40)
        ).all()
    )
    out: list[dict] = []
    for r in rows:
        out.append(
            {
                "id": r.product_id,
                "name": r.product_name,
                "barcode": r.product_barcode,
                "product_name": r.product_name,
                "product_barcode": r.product_barcode,
                "_from_stock": True,
            }
        )
    return out


def search_product(
    q: str,
    *,
    min_score: float = 0.42,
    db: Session | None = None,
    tenant_id: int | None = None,
    branch_id: int = 0,
) -> dict | None:
    query = (q or "").strip()
    if not query:
        return None

    if re.fullmatch(r"\d{6,20}", query):
        items = _fetch_catalog(query, page_size=5)
        for it in items:
            if str(it.get("barcode") or "").strip() == query:
                return it

    by_id: dict[int, dict] = {}

    # 1) Avval shu do‘kon ombori (tez)
    if db is not None and tenant_id:
        for it in _search_stock(db, tenant_id=tenant_id, branch_id=branch_id, spoken=query):
            try:
                by_id[int(it["id"])] = it
            except Exception:
                pass

    # 2) Katalog — kam so‘rov
    for term in _search_terms(query):
        for it in _fetch_catalog(term, page_size=20):
            try:
                by_id[int(it["id"])] = it
            except Exception:
                continue
        # yetarli yaxshi hit bo‘lsa to‘xtash
        if by_id:
            best_now = max(_score_product(query, it) for it in by_id.values())
            if best_now >= 0.72:
                break

    if not by_id:
        return None

    ranked = sorted(
        ((_score_product(query, it), it) for it in by_id.values()),
        key=lambda x: x[0],
        reverse=True,
    )
    best_score, best = ranked[0]
    if best_score < min_score:
        return None
    return best


def match_products(
    q: str,
    *,
    limit: int = 8,
    db: Session | None = None,
    tenant_id: int | None = None,
    branch_id: int = 0,
) -> list[dict]:
    query = (q or "").strip()
    if not query:
        return []
    by_id: dict[int, dict] = {}
    if db is not None and tenant_id:
        for it in _search_stock(db, tenant_id=tenant_id, branch_id=branch_id, spoken=query):
            try:
                by_id[int(it["id"])] = it
            except Exception:
                pass
    for term in _search_terms(query):
        for it in _fetch_catalog(term, page_size=20):
            try:
                by_id[int(it["id"])] = it
            except Exception:
                continue
        if len(by_id) >= 60:
            break
    ranked = sorted(
        ((_score_product(query, it), it) for it in by_id.values()),
        key=lambda x: x[0],
        reverse=True,
    )
    out: list[dict] = []
    for score, it in ranked[: max(1, limit)]:
        if score < 0.28:
            continue
        row = dict(it)
        row["match_score"] = round(float(score), 3)
        out.append(row)
    return out
