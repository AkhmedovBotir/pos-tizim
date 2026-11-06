"""10 ta tayyor chek formati — do‘kon tanlab o‘zgartiradi."""

from __future__ import annotations

# XP-365B / termal: chap zaxira uchun 58mm da 28 belgi (32 kesilardi)
PAPER_CHARS = {58: 28, 80: 42}


def chars_for_paper(paper_width_mm: int, chars_per_line: int = 0) -> int:
    if chars_per_line and chars_per_line > 0:
        return min(80, max(16, chars_per_line))
    return PAPER_CHARS.get(paper_width_mm, 32)


def _t(
    id_: str,
    content: str,
    *,
    align: str = "center",
    bold: bool = False,
    size: str = "md",
) -> dict:
    return {
        "id": id_,
        "type": "text",
        "content": content,
        "align": align,
        "bold": bold,
        "size": size,
    }


def _d(id_: str, style: str = "dash") -> dict:
    return {"id": id_, "type": "divider", "style": style}


def _m(id_: str, fields: list[str]) -> dict:
    return {"id": id_, "type": "meta", "fields": fields}


def default_blocks_classic() -> list[dict]:
    return [
        {"id": "b1", "type": "logo"},
        _t("b2", "{{store_name}}", bold=True, size="lg"),
        _t("b3", "{{store_address}}", size="sm"),
        _t("b4", "Tel: {{store_phone}}", size="sm"),
        _d("b5"),
        _m("b6", ["sale_id", "date", "time", "cashier", "branch"]),
        _d("b7"),
        {"id": "b8", "type": "items"},
        _d("b9", "equals"),
        {"id": "b10", "type": "totals"},
        _d("b11"),
        _t("b12", "Xaridingiz uchun rahmat!"),
    ]


def blocks_compact() -> list[dict]:
    return [
        _t("c1", "{{store_name}}", bold=True),
        _d("c2"),
        _m("c3", ["sale_id", "date", "cashier"]),
        {"id": "c4", "type": "items"},
        {"id": "c5", "type": "totals"},
        _t("c6", "Rahmat!", size="sm"),
    ]


def blocks_rich() -> list[dict]:
    return [
        {"id": "r1", "type": "logo"},
        _t("r2", "{{store_name}}", bold=True, size="lg"),
        _t("r3", "{{store_city}}, {{store_address}}", size="sm"),
        _t("r4", "{{store_phone}}", size="sm"),
        _d("r5", "double"),
        _m("r6", ["sale_id", "date", "time", "cashier", "branch", "payment", "customer"]),
        _d("r7"),
        {"id": "r8", "type": "items"},
        _d("r9", "equals"),
        {"id": "r10", "type": "totals"},
        _d("r11"),
        _t("r12", "Mijoz: {{customer_name}}", align="left", size="sm"),
        _t("r13", "Qayta tashrif buyuring!", bold=True),
    ]


def blocks_minimal() -> list[dict]:
    return [
        _t("m1", "{{store_name}}", bold=True, size="sm"),
        _m("m2", ["sale_id", "date"]),
        {"id": "m3", "type": "items"},
        {"id": "m4", "type": "totals"},
    ]


def blocks_logo_focus() -> list[dict]:
    return [
        {"id": "l1", "type": "logo"},
        _d("l2", "space"),
        _t("l3", "{{store_name}}", bold=True, size="lg"),
        _t("l4", "{{store_phone}}", size="sm"),
        _d("l5", "double"),
        {"id": "l6", "type": "items"},
        _d("l7", "equals"),
        {"id": "l8", "type": "totals"},
        _t("l9", "www.dokon.uz", size="sm"),
    ]


def blocks_english() -> list[dict]:
    return [
        {"id": "e1", "type": "logo"},
        _t("e2", "{{store_name}}", bold=True, size="lg"),
        _t("e3", "{{store_address}}", size="sm"),
        _d("e4"),
        _m("e5", ["sale_id", "date", "time", "cashier", "payment"]),
        _d("e6"),
        {"id": "e7", "type": "items"},
        _d("e8", "equals"),
        {"id": "e9", "type": "totals"},
        _d("e10"),
        _t("e11", "Thank you for your purchase!", bold=True),
        _t("e12", "Have a nice day!", size="sm"),
    ]


def blocks_cafe() -> list[dict]:
    return [
        _t("f1", "✦ {{store_name}} ✦", bold=True, size="lg"),
        _t("f2", "{{store_city}}", size="sm"),
        _d("f3", "dash"),
        _m("f4", ["sale_id", "date", "time", "cashier"]),
        _d("f5"),
        {"id": "f6", "type": "items"},
        _d("f7", "equals"),
        {"id": "f8", "type": "totals"},
        _d("f9"),
        _t("f10", "Yoqimli ishtaha!", bold=True),
        _t("f11", "Instagram: @{{store_name}}", size="sm"),
    ]


def blocks_pharmacy() -> list[dict]:
    return [
        {"id": "p1", "type": "logo"},
        _t("p2", "{{store_name}}", bold=True, size="lg"),
        _t("p3", "Dori-darmon · {{store_phone}}", size="sm"),
        _d("p4", "double"),
        _m("p5", ["sale_id", "date", "time", "cashier", "branch"]),
        _d("p6"),
        {"id": "p7", "type": "items"},
        _d("p8", "equals"),
        {"id": "p9", "type": "totals"},
        _d("p10"),
        _t("p11", "Retsept va saqlash shartlariga rioya qiling", size="sm"),
        _t("p12", "Sog‘ligingiz uchun rahmat!", bold=True),
    ]


def blocks_wholesale() -> list[dict]:
    return [
        _t("w1", "{{store_name}} — ULGURJI", bold=True, size="lg"),
        _t("w2", "{{store_address}} · {{store_phone}}", size="sm"),
        _d("w3", "equals"),
        _m("w4", ["sale_id", "date", "time", "cashier", "customer", "payment", "branch"]),
        _d("w5"),
        {"id": "w6", "type": "items"},
        _d("w7", "double"),
        {"id": "w8", "type": "totals"},
        _d("w9"),
        _t("w10", "Mijoz: {{customer_name}} / {{customer_phone}}", align="left", size="sm"),
        _t("w11", "Hisob-faktura o‘rniga chek", size="sm"),
    ]


def blocks_gift() -> list[dict]:
    return [
        _t("g1", "🎁 {{store_name}}", bold=True, size="lg"),
        _t("g2", "Sovg‘a cheki", bold=True),
        _d("g3", "dash"),
        _m("g4", ["sale_id", "date", "cashier"]),
        {"id": "g5", "type": "items"},
        {"id": "g6", "type": "totals"},
        _d("g7"),
        _t("g8", "Tabriklaymiz!", bold=True),
        _t("g9", "Yaxshi kunlar tilaymiz", size="sm"),
    ]


def blocks_invoice80() -> list[dict]:
    return [
        {"id": "i1", "type": "logo"},
        _t("i2", "{{store_name}}", bold=True, size="lg"),
        _t("i3", "{{store_city}}, {{store_address}}", size="sm"),
        _t("i4", "Tel: {{store_phone}}", size="sm"),
        _d("i5", "double"),
        _t("i6", "SOTUV CHEKI / INVOICE", bold=True),
        _m("i7", ["sale_id", "date", "time", "cashier", "branch", "payment", "customer"]),
        _d("i8"),
        {"id": "i9", "type": "items"},
        _d("i10", "equals"),
        {"id": "i11", "type": "totals"},
        _d("i12", "double"),
        _t("i13", "Jami: {{total}} so‘m", bold=True, size="lg"),
        _t("i14", "To‘lov: {{payment_method}}", align="left", size="sm"),
        _t("i15", "Kassir: {{cashier}}", align="left", size="sm"),
        _d("i16"),
        _t("i17", "Xizmatimizdan foydalanganingiz uchun rahmat!", size="sm"),
    ]


DEFAULT_PRESETS: list[dict] = [
    {
        "key": "classic",
        "name": "1. Klassik",
        "description": "Logo + do‘kon + meta + mahsulot + jami",
        "paper_width_mm": 58,
        "chars_per_line": 0,
        "logo_width_percent": 40,
        "blocks": default_blocks_classic(),
    },
    {
        "key": "compact",
        "name": "2. Ixcham",
        "description": "Eng qisqa — tez chop etish",
        "paper_width_mm": 58,
        "chars_per_line": 0,
        "logo_width_percent": 30,
        "blocks": blocks_compact(),
    },
    {
        "key": "rich",
        "name": "3. Batafsil",
        "description": "Mijoz, to‘lov, filial — to‘liq",
        "paper_width_mm": 80,
        "chars_per_line": 0,
        "logo_width_percent": 50,
        "blocks": blocks_rich(),
    },
    {
        "key": "minimal",
        "name": "4. Minimal",
        "description": "Faqat nom, chek №, mahsulot, jami",
        "paper_width_mm": 58,
        "chars_per_line": 0,
        "logo_width_percent": 25,
        "blocks": blocks_minimal(),
    },
    {
        "key": "logo_focus",
        "name": "5. Logo markaz",
        "description": "Katta logo, brend e’tibori",
        "paper_width_mm": 58,
        "chars_per_line": 0,
        "logo_width_percent": 70,
        "blocks": blocks_logo_focus(),
    },
    {
        "key": "english",
        "name": "6. English",
        "description": "Inglizcha «Thank you» formati",
        "paper_width_mm": 58,
        "chars_per_line": 0,
        "logo_width_percent": 45,
        "blocks": blocks_english(),
    },
    {
        "key": "cafe",
        "name": "7. Kafe / Restoran",
        "description": "Yoqimli ishtaha, yumshoq uslub",
        "paper_width_mm": 58,
        "chars_per_line": 0,
        "logo_width_percent": 35,
        "blocks": blocks_cafe(),
    },
    {
        "key": "pharmacy",
        "name": "8. Dorixona",
        "description": "Tibbiy eslatma bilan",
        "paper_width_mm": 58,
        "chars_per_line": 0,
        "logo_width_percent": 40,
        "blocks": blocks_pharmacy(),
    },
    {
        "key": "wholesale",
        "name": "9. Ulgurji",
        "description": "Mijoz + to‘lov + filial — B2B",
        "paper_width_mm": 80,
        "chars_per_line": 0,
        "logo_width_percent": 35,
        "blocks": blocks_wholesale(),
    },
    {
        "key": "invoice80",
        "name": "10. Invoice 80mm",
        "description": "Keng qog‘oz, to‘liq invoice",
        "paper_width_mm": 80,
        "chars_per_line": 0,
        "logo_width_percent": 45,
        "blocks": blocks_invoice80(),
    },
]

# gift as bonus was 10th before invoice - we have exactly 10 above.
# Keep gift available if needed later; user asked for 10.

PLACEHOLDER_HELP: list[dict] = [
    {"key": "{{store_name}}", "label": "Do‘kon nomi"},
    {"key": "{{store_phone}}", "label": "Telefon"},
    {"key": "{{store_address}}", "label": "Manzil"},
    {"key": "{{store_city}}", "label": "Shahar"},
    {"key": "{{branch_name}}", "label": "Filial"},
    {"key": "{{sale_id}}", "label": "Chek raqami"},
    {"key": "{{date}}", "label": "Sana"},
    {"key": "{{time}}", "label": "Vaqt"},
    {"key": "{{cashier}}", "label": "Kassir"},
    {"key": "{{payment_method}}", "label": "To‘lov turi"},
    {"key": "{{customer_name}}", "label": "Mijoz nomi"},
    {"key": "{{customer_phone}}", "label": "Mijoz telefoni"},
    {"key": "{{subtotal}}", "label": "Oraliq summa"},
    {"key": "{{discount}}", "label": "Chegirma"},
    {"key": "{{total}}", "label": "Jami"},
]

DEFAULT_HEADER_LINES: list[str] = [
    "{{store_name}}",
    "{{store_address}}",
    "Tel: {{store_phone}}",
]

DEFAULT_FOOTER_LINES: list[str] = [
    "Xaridingiz uchun rahmat!",
]


def build_simple_blocks(
    *,
    show_logo: bool,
    header_lines: list[str] | None,
    footer_lines: list[str] | None,
    show_meta: bool = True,
    show_items: bool = True,
    show_totals: bool = True,
) -> list[dict]:
    """Oddiy sozlamadan render bloklari (shablon o‘rniga)."""
    blocks: list[dict] = []
    n = 0

    def nid() -> str:
        nonlocal n
        n += 1
        return f"s{n}"

    if show_logo:
        blocks.append({"id": nid(), "type": "logo"})

    headers = [h for h in (header_lines or []) if (h or "").strip()]
    for i, line in enumerate(headers):
        blocks.append(
            {
                "id": nid(),
                "type": "text",
                "content": line.strip(),
                "align": "center",
                "bold": i == 0,
                "size": "lg" if i == 0 else "sm",
            }
        )

    if headers or show_logo:
        blocks.append({"id": nid(), "type": "divider", "style": "dash"})

    if show_meta:
        blocks.append(
            {
                "id": nid(),
                "type": "meta",
                "fields": ["sale_id", "date", "time", "cashier", "branch"],
            }
        )
        blocks.append({"id": nid(), "type": "divider", "style": "dash"})

    if show_items:
        blocks.append({"id": nid(), "type": "items"})

    if show_totals:
        blocks.append({"id": nid(), "type": "divider", "style": "equals"})
        blocks.append({"id": nid(), "type": "totals"})

    footers = [f for f in (footer_lines or []) if (f or "").strip()]
    if footers:
        blocks.append({"id": nid(), "type": "divider", "style": "dash"})
        for line in footers:
            blocks.append(
                {
                    "id": nid(),
                    "type": "text",
                    "content": line.strip(),
                    "align": "center",
                    "bold": False,
                    "size": "sm",
                }
            )

    return blocks
