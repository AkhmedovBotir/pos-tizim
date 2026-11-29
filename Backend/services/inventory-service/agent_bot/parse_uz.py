"""Ovoz/matn — miqdor, narx va to‘liq kirim qatori (bir xabarda)."""

from __future__ import annotations

import re
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

_WORD_NUM: dict[str, int] = {
    "nol": 0,
    "bir": 1,
    "bitta": 1,
    "ikki": 2,
    "ikkita": 2,
    "uch": 3,
    "uchta": 3,
    "tort": 4,
    "to‘rt": 4,
    "to'rt": 4,
    "to‘rtta": 4,
    "to'rtta": 4,
    "besh": 5,
    "beshta": 5,
    "olti": 6,
    "oltita": 6,
    "yetti": 7,
    "yettita": 7,
    "sakkiz": 8,
    "sakkizta": 8,
    "toqqiz": 9,
    "to‘qqiz": 9,
    "to'qqiz": 9,
    "to‘qqizta": 9,
    "to'qqizta": 9,
    "on": 10,
    "o‘n": 10,
    "o'n": 10,
    "onta": 10,
    "o‘nta": 10,
    "o'nta": 10,
    "yigirma": 20,
    "yigirmata": 20,
    "ottiz": 30,
    "o‘ttiz": 30,
    "o'ttiz": 30,
    "qirq": 40,
    "ellik": 50,
    "oltmish": 60,
    "yetmish": 70,
    "sakson": 80,
    "toqson": 90,
    "to‘qson": 90,
    "to'qson": 90,
    "yuz": 100,
}

# Gapirish shabloni (Telegramda ko‘rsatiladi)
KIRIM_SPEAK_TEMPLATE = (
    "🎤 Bitta xabarda ayting (alohida-alohida emas):\n\n"
    "📌 Shablon:\n"
    "«nom, miqdor, kirim narxi»\n\n"
    "Misollar:\n"
    "• Coca-cola 0.33, 20 dona, 12000\n"
    "• Pepsi, o‘nta, o‘n ming\n"
    "• Non 5 ta 3500 so‘m\n"
    "• Fanta, yigirma, 0\n\n"
    "Tartib: mahsulot → miqdor → olish narxi (so‘m)."
)


@dataclass
class KirimLineParse:
    product_name: str
    qty: Decimal | None
    buy_price: Decimal | None
    ok: bool
    detail: str = ""


def _norm(text: str) -> str:
    s = (text or "").strip().lower()
    s = s.replace("ʻ", "'").replace("’", "'").replace("`", "'")
    s = s.replace("‘", "'")
    return s


def _to_dec(raw: str) -> Decimal | None:
    t = (raw or "").strip().replace(" ", "").replace(",", ".")
    if not t or t.count(".") > 1:
        return None
    try:
        val = Decimal(t)
        return val if val >= 0 else None
    except (InvalidOperation, ValueError):
        return None


def _words_to_int(tokens: list[str]) -> int | None:
    """«o'n ikki» → 12, «yigirma» → 20, «yuz» → 100."""
    if not tokens:
        return None
    total = 0
    i = 0
    while i < len(tokens):
        w = tokens[i]
        if w not in _WORD_NUM:
            return None
        n = _WORD_NUM[w]
        if n == 100:
            total = max(total, 1) * 100
            i += 1
            continue
        if n >= 10 and n % 10 == 0 and i + 1 < len(tokens):
            nxt = _WORD_NUM.get(tokens[i + 1])
            if nxt is not None and 1 <= nxt <= 9:
                total += n + nxt
                i += 2
                continue
        total += n
        i += 1
    return total if total >= 0 else None


def _extract_word_number_span(raw: str) -> tuple[int | None, str | None]:
    """Matndan so‘zli son spanini topadi. (qiymat, matched_text)."""
    tokens = re.findall(r"[a-zA-Zа-яА-ЯёЁʻʼ''o‘g‘]+", raw, flags=re.IGNORECASE)
    # Normallashtirish
    norm_toks = [_norm(t) for t in tokens]
    best: tuple[int, int, int] | None = None  # start, end, value
    for i in range(len(norm_toks)):
        for j in range(i + 1, min(i + 5, len(norm_toks)) + 1):
            chunk = norm_toks[i:j]
            if any(t not in _WORD_NUM for t in chunk):
                continue
            val = _words_to_int(chunk)
            if val is None:
                continue
            # Uzoqroq match afzal
            if best is None or (j - i) > (best[1] - best[0]):
                best = (i, j, val)
    if not best:
        return None, None
    i, j, val = best
    matched = " ".join(tokens[i:j])
    return val, matched


def parse_qty(text: str) -> Decimal | None:
    """
    '10', '10 ta', '10 dona', 'oltita',
    'Coca-Cola 0,33 likdan 10 dona berildi' → 10
    """
    raw = _norm(text)
    if not raw:
        return None

    only = _to_dec(raw.replace(" ", ""))
    if only is not None and only > 0 and re.fullmatch(r"[\d\s.,]+", raw):
        return only

    tagged = list(
        re.finditer(
            r"(\d+(?:[.,]\d+)?)\s*(dona|ta|kg|шт|piece|pcs)\b",
            raw,
            flags=re.IGNORECASE,
        )
    )
    if tagged:
        return _to_dec(tagged[-1].group(1))

    m_end = re.search(
        r"(\d+(?:[.,]\d+)?)\s*(?:dona|ta)?\s*(?:berildi|berdi|oldim|keldi|qabul)?\s*$",
        raw,
    )
    if m_end:
        v = _to_dec(m_end.group(1))
        if v is not None and v > 0:
            return v

    # So‘zli: «yigirma dona», «oltita»
    for word, num in sorted(_WORD_NUM.items(), key=lambda x: -len(x[0])):
        if num <= 0:
            continue
        if re.search(rf"\b{re.escape(word)}\b(?:\s*(?:dona|ta))?", raw):
            # Agar «ming» yonida bo‘lsa — bu narx, miqdor emas
            if re.search(rf"\b{re.escape(word)}\b\s*ming\b", raw):
                continue
            return Decimal(num)

    nums = re.findall(r"\d+(?:[.,]\d+)?", raw)
    if not nums:
        return None
    ints = [n for n in nums if "," not in n and "." not in n]
    if ints:
        v = _to_dec(ints[-1])
        return v if v and v > 0 else None
    v = _to_dec(nums[-1])
    return v if v and v > 0 else None


def parse_price(text: str) -> Decimal | None:
    raw = _norm(text)
    if not raw:
        return None
    if raw in (
        "0",
        "-",
        "yoq",
        "yo'q",
        "yo‘q",
        "skip",
        "otkaz",
        "o'tkaz",
        "o‘tkaz",
        "yoqol",
        "narxsiz",
        "bepul",
    ):
        return Decimal("0")

    # «o'n ikki ming», «yigirma ming»
    m_words_ming = re.search(
        r"((?:[a-zA-Zа-яёʻʼ''o‘]+\s*){1,4})ming\b",
        raw,
    )
    if m_words_ming:
        span = _norm(m_words_ming.group(1))
        toks = [t for t in re.findall(r"[a-z']+", span) if t]
        # oxirgi 1–3 so‘z
        for k in range(min(3, len(toks)), 0, -1):
            chunk = toks[-k:]
            if all(t in _WORD_NUM for t in chunk):
                base = _words_to_int(chunk)
                if base is not None and base > 0:
                    return Decimal(base) * Decimal("1000")

    m_ming = re.search(r"(\d+(?:[.,]\d+)?)\s*ming\b", raw)
    if m_ming:
        base = _to_dec(m_ming.group(1))
        if base is not None:
            return base * Decimal("1000")

    tagged = list(
        re.finditer(
            r"(\d+(?:[ .\u00a0]\d{3})*(?:[.,]\d+)?)\s*(?:so['’‘`]?m|sum|uzs)?\b",
            raw,
        )
    )
    if tagged:
        cand = tagged[-1].group(1).replace(" ", "").replace("\u00a0", "")
        v = _to_dec(cand)
        if v is not None:
            return v

    # Faqat so‘zli narx (ming siz) — kam uchraydi
    wval, _ = _extract_word_number_span(raw)
    if wval is not None and wval >= 100:
        return Decimal(wval)

    nums = re.findall(r"\d+(?:[.,]\d+)?", raw)
    if not nums:
        return None
    vals = [v for v in (_to_dec(n) for n in nums) if v is not None]
    if not vals:
        return None
    return max(vals)


def parse_kirim_line(text: str) -> KirimLineParse:
    """
    Bitta xabar: «Coca-cola 0.33, 20 dona, 12000»
    → nom + miqdor + kirim narxi.
    """
    original = (text or "").strip()
    if not original:
        return KirimLineParse("", None, None, False, "Bo‘sh xabar")

    raw = _norm(original)
    work = original.strip()
    buy: Decimal | None = None
    qty: Decimal | None = None

    # --- Narx (oxiridan) ---
    price_patterns = [
        r"(?:,\s*|\s+)((?:[a-zA-Zа-яёʻʼ''o‘]+\s+){0,3}\d*(?:\s*[a-zA-Zа-яёʻʼ''o‘]+)?\s*ming)\s*(?:so['’‘`]?m|sum)?\s*$",
        r"(?:,\s*|\s+)(\d+(?:[ .\u00a0]\d{3})*(?:[.,]\d+)?)\s*(?:so['’‘`]?m|sum|uzs)?\s*$",
        r"(?:,\s*|\s+)(0|nol|yo['’‘`]?q|narxsiz)\s*$",
        r"(?:narxi|narx|olish|kirim)\s*[:=]?\s*((?:[a-zA-Zа-яёʻʼ''o‘]+\s+){0,3}\d*\s*ming|\d+(?:[ .,]\d+)*)\s*$",
    ]
    for pat in price_patterns:
        m = re.search(pat, work, flags=re.IGNORECASE)
        if not m:
            continue
        span = m.group(1)
        parsed = parse_price(span)
        if parsed is None and _norm(span) in ("0", "nol", "yoq", "yo'q", "yo‘q", "narxsiz"):
            parsed = Decimal("0")
        if parsed is not None:
            buy = parsed
            work = work[: m.start()].rstrip(" ,;.-")
            break

    # Agar hali narx yo‘q — butun matndan (lekin miqdorni chalkashtirmaslik)
    if buy is None:
        m_ming = re.search(
            r"((?:[a-zA-Zа-яёʻʼ''o‘]+\s+){1,3}\d*\s*)?(\d+(?:[.,]\d+)?\s*)?ming\b",
            work,
            flags=re.IGNORECASE,
        )
        if m_ming:
            parsed = parse_price(m_ming.group(0))
            if parsed is not None:
                buy = parsed
                work = (work[: m_ming.start()] + work[m_ming.end() :]).strip(" ,;.-")

    # --- Miqdor ---
    qty_patterns = [
        r"(?:,\s*|\s+)(\d+(?:[.,]\d+)?)\s*(dona|ta|kg|шт|piece|pcs)\b",
        r"(?:,\s*|\s+)(bir|bitta|ikki|ikkita|uch|uchta|to['’‘`]?rt(?:ta)?|besh(?:ta)?|olti(?:ta)?|yetti(?:ta)?|sakkiz(?:ta)?|to['’‘`]?qqiz(?:ta)?|o['’‘`]?n(?:ta)?|yigirma(?:ta)?|o['’‘`]?ttiz|qirq|ellik)\s*(?:dona|ta)?\b",
        r"(?:,\s*|\s+)(\d+(?:[.,]\d+)?)\s*$",
    ]
    for pat in qty_patterns:
        matches = list(re.finditer(pat, work, flags=re.IGNORECASE))
        if not matches:
            continue
        m = matches[-1]
        span = m.group(0)
        parsed = parse_qty(span)
        if parsed is not None:
            qty = parsed
            work = (work[: m.start()] + work[m.end() :]).strip(" ,;.-")
            break

    if qty is None:
        # Matnda «N dona» qolgan bo‘lishi mumkin
        qty = parse_qty(work)
        if qty is not None:
            # Miqdor fragmentini nomdan olib tashlash
            m2 = re.search(
                rf"{re.escape(str(qty))}\s*(dona|ta)?\b",
                work,
                flags=re.IGNORECASE,
            )
            if m2:
                work = (work[: m2.start()] + work[m2.end() :]).strip(" ,;.-")
            else:
                for word, num in sorted(_WORD_NUM.items(), key=lambda x: -len(x[0])):
                    if num == int(qty) and re.search(rf"\b{re.escape(word)}\b", _norm(work)):
                        work = re.sub(rf"\b{re.escape(word)}\b(?:\s*(?:dona|ta))?", "", work, count=1, flags=re.I)
                        work = work.strip(" ,;.-")
                        break

    name = re.sub(r"\s{2,}", " ", work).strip(" ,;.-")
    # Juda qisqa yoki faqat son
    if not name or re.fullmatch(r"[\d\s.,]+", name):
        return KirimLineParse(
            "",
            qty,
            buy,
            False,
            "Mahsulot nomi topilmadi. " + KIRIM_SPEAK_TEMPLATE,
        )
    if qty is None:
        return KirimLineParse(
            name[:255],
            None,
            buy,
            False,
            f"«{name}» — miqdor yo‘q.\n\n{KIRIM_SPEAK_TEMPLATE}",
        )

    # Narx ixtiyoriy — yo‘q bo‘lsa 0
    if buy is None:
        buy = Decimal("0")

    return KirimLineParse(name[:255], qty, buy, True, "")
