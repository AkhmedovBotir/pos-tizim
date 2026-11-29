"""Windows chop — Qoshida GDI dizayni (Xprinter XP-365B), zaxira ESC/POS."""

from __future__ import annotations

import base64
import os
import tempfile
from pathlib import Path
import re
import sys
from typing import Any

DEFAULT_PRINTER = os.environ.get("ERECEIPT_PRINTER_NAME", "Xprinter XP-365B")
DEFAULT_WIDTH_MM = int(os.environ.get("ERECEIPT_PAPER_WIDTH_MM", "80"))


def _text_lines(lines: list[dict[str, Any]] | list[str]) -> list[str]:
    out: list[str] = []
    for ln in lines:
        if isinstance(ln, str):
            out.append(ln)
            continue
        if (ln.get("kind") or "text") == "logo":
            continue
        out.append(str(ln.get("text") or ""))
    while out and not out[-1].strip():
        out.pop()
    return out


def _thermal_ascii(text: str) -> str:
    repl = {
        "‘": "'",
        "’": "'",
        "ʻ": "'",
        "ʼ": "'",
        "o‘": "o'",
        "O‘": "O'",
        "g‘": "g'",
        "G‘": "G'",
        "—": "-",
        "–": "-",
        "…": "...",
        "№": "N",
        "«": '"',
        "»": '"',
    }
    s = text or ""
    for a, b in repl.items():
        s = s.replace(a, b)
    return re.sub(r"[^\x09\x0a\x0d\x20-\x7e]", "?", s)


def _find_logo_image(ticket: dict[str, Any]) -> str | None:
    p = ticket.get("logo_path")
    media_root = Path(__file__).resolve().parents[1] / "media"
    if p and os.path.isabs(p) and os.path.isfile(p):
        return p
    if p:
        cand = media_root / p.lstrip("/\\")
        if cand.is_file():
            return str(cand)
    url = str(ticket.get("logo_url") or "")
    if url:
        for prefix in ["ereceipt/", "media/"]:
            idx = url.find(prefix)
            if idx != -1:
                rel = url[idx:]
                if rel.startswith("media/"):
                    rel = rel[len("media/") :]
                cand = media_root / rel
                if cand.is_file():
                    return str(cand)
        if os.path.isfile(url):
            return url
    return None


def _calc_logo_size(img_path: str, canvas_width: int, pct: Any) -> tuple[int, int]:
    try:
        from PIL import Image

        pct_val = int(pct or 40)
        pct_val = max(15, min(80, pct_val))
        dest_w = int(canvas_width * (pct_val / 100))
        with Image.open(img_path) as im:
            w, h = im.size
            if w > 0 and h > 0:
                ratio = h / w
                dest_h = max(20, min(int(dest_w * ratio), int(canvas_width * 0.7)))
                return dest_w, dest_h
    except Exception:
        pass
    w = int(canvas_width * 0.3)
    return w, w


def _estimate_ticket_height_tenths(ticket: dict[str, Any], width_mm: int = 80) -> int:
    """Kontent balandligi + kesish (tear-bar) bo‘shligi. Ortig‘icha bo‘sh qog‘oz yo‘q."""
    is_80 = width_mm >= 70
    # GDI chizish bilan bir xil taxminiy o‘lchamlar (203 DPI)
    line_h = 26
    width_px = 576 if is_80 else 384
    col_name_w = int(width_px * 0.46) if is_80 else int(width_px * 0.42)
    # Taxminiy belgi eni (~10px Arial 24)
    chars_per_name = max(8, col_name_w // 10)

    # Yuqori margin — golovka kesib tashlamasligi uchun
    y = 28
    y += 38  # check_label + datetime
    logo_file = _find_logo_image(ticket)
    if logo_file:
        _, logo_h = _calc_logo_size(logo_file, width_px, ticket.get("logo_width_percent"))
        y += logo_h + 12

    y += 45  # shop title
    if str(ticket.get("seller_name") or "").strip():
        y += 32
    for _ in ticket.get("header_extra") or []:
        y += 22
    if ticket.get("customer_line"):
        y += 28
    y += 12  # separator

    if ticket.get("show_items", True):
        y += 30 + 12  # table header
        items = ticket.get("items") or []
        for idx, it in enumerate(items):
            name = str(it.get("name") or "").strip()
            words = name.split() or [""]
            cur_len = 0
            lines_cnt = 1
            for w in words:
                w_len = len(w)
                if cur_len + w_len + (1 if cur_len > 0 else 0) <= chars_per_name:
                    cur_len += w_len + (1 if cur_len > 0 else 0)
                else:
                    lines_cnt += max(1, (w_len + chars_per_name - 1) // chars_per_name)
                    cur_len = w_len % chars_per_name
            y += lines_cnt * line_h + 3
            if idx < len(items) - 1:
                y += 7
        y += 14

    if ticket.get("show_totals", True):
        y += 45  # JAMI TO'LOV
        y += 32  # to'lov turi
        if ticket.get("discount"):
            y += 28
        if ticket.get("cash_amount"):
            y += 32
        if ticket.get("card_amount"):
            y += 32
        if ticket.get("change_amount"):
            y += 32
        y += 16

    y += 30  # TO'LANGAN
    footers = ticket.get("footer_lines")
    if footers is None:
        footers = ["Xaridingiz uchun rahmat!"]
    for _ in footers:
        y += 28

    if ticket.get("qr_image_data_url") or ticket.get("market_url"):
        caption = str(ticket.get("qr_caption") or "").strip()
        if caption:
            max_c = 28 if is_80 else 20
            words = caption.split()
            lines_c = 1
            cur = 0
            for wd in words:
                if cur == 0:
                    cur = len(wd)
                elif cur + 1 + len(wd) <= max_c:
                    cur += 1 + len(wd)
                else:
                    lines_c += 1
                    cur = len(wd)
            y += lines_c * 24
        if ticket.get("qr_image_data_url"):
            qr_side = max(120, min(int(width_px * 0.42), 220))
            y += qr_side + 12
        elif ticket.get("market_url"):
            y += 24

    y += 4 + 8  # cut dash
    # 203 DPI: px → 0.1 mm  (px * 254 / 203)
    content_tenths = (y * 254) // 203
    # XP-365B: print head → tear-off bar ~12–14 mm
    TEAR_BAR_OFFSET_TENTHS = 140
    width_tenths = width_mm * 10
    # Portrait: balandlik enidan biroz katta (aks holda 90° aylanadi)
    min_portrait = width_tenths + 80
    return max(content_tenths + TEAR_BAR_OFFSET_TENTHS, min_portrait)


def _draw_gdi_image(
    gdi32: Any,
    hdc: Any,
    img_path: str,
    dest_x: int,
    dest_y: int,
    dest_w: int,
    dest_h: int,
) -> None:
    try:
        import ctypes
        from ctypes import wintypes
        from PIL import Image

        im = Image.open(img_path).convert("RGB")
        resized = im.resize((dest_w, dest_h), Image.Resampling.LANCZOS)
        w, h = resized.size
        r, g, b = resized.split()
        bgr = Image.merge("RGB", (b, g, r))
        flipped = bgr.transpose(Image.FLIP_TOP_BOTTOM)
        raw = flipped.tobytes()
        row_bytes = w * 3
        stride = ((row_bytes + 3) // 4) * 4
        if stride != row_bytes:
            pad = b"\x00" * (stride - row_bytes)
            padded = bytearray()
            for i in range(h):
                padded.extend(raw[i * row_bytes : (i + 1) * row_bytes] + pad)
            dib_bytes = bytes(padded)
        else:
            dib_bytes = raw

        class BITMAPINFOHEADER(ctypes.Structure):
            _fields_ = [
                ("biSize", wintypes.DWORD),
                ("biWidth", wintypes.LONG),
                ("biHeight", wintypes.LONG),
                ("biPlanes", wintypes.WORD),
                ("biBitCount", wintypes.WORD),
                ("biCompression", wintypes.DWORD),
                ("biSizeImage", wintypes.DWORD),
                ("biXPelsPerMeter", wintypes.LONG),
                ("biYPelsPerMeter", wintypes.LONG),
                ("biClrUsed", wintypes.DWORD),
                ("biClrImportant", wintypes.DWORD),
            ]

        bmi = BITMAPINFOHEADER()
        bmi.biSize = ctypes.sizeof(BITMAPINFOHEADER)
        bmi.biWidth = w
        bmi.biHeight = h
        bmi.biPlanes = 1
        bmi.biBitCount = 24
        bmi.biCompression = 0
        bmi.biSizeImage = len(dib_bytes)

        gdi32.SetStretchBltMode(hdc, 3)
        buf = (ctypes.c_char * len(dib_bytes)).from_buffer_copy(dib_bytes)
        gdi32.StretchDIBits(
            hdc,
            dest_x,
            dest_y,
            dest_w,
            dest_h,
            0,
            0,
            w,
            h,
            buf,
            ctypes.byref(bmi),
            0,
            0x00CC0020,
        )
    except Exception:
        pass


def _materialize_data_url_png(data_url: str | None) -> str | None:
    """data:image/png;base64,... → vaqtinchalik PNG yo‘li."""
    raw = (data_url or "").strip()
    if not raw.startswith("data:") or "," not in raw:
        return None
    try:
        b64 = raw.split(",", 1)[1]
        data = base64.b64decode(b64)
        fd, path = tempfile.mkstemp(suffix=".png")
        with os.fdopen(fd, "wb") as f:
            f.write(data)
        return path
    except Exception:
        return None


def _escpos_raster_image(img_path: str, max_w: int = 160) -> bytes:
    try:
        from PIL import Image

        im = Image.open(img_path).convert("L")
        w = min(max_w, im.width)
        w = max(16, (w // 8) * 8)
        h = max(16, int(im.height * (w / im.width)))
        im = im.resize((w, h), Image.Resampling.LANCZOS).convert("1")
        out = bytearray()
        out.extend(b"\x1b\x61\x01")  # center
        x_bytes = w // 8
        out.extend(b"\x1d\x76\x30\x00")
        out.extend(bytes([x_bytes & 0xFF, (x_bytes >> 8) & 0xFF]))
        out.extend(bytes([h & 0xFF, (h >> 8) & 0xFF]))
        out.extend(im.tobytes())
        out.extend(b"\n")
        out.extend(b"\x1b\x61\x00")  # left
        return bytes(out)
    except Exception:
        return b""


def build_escpos_from_ticket(ticket: dict[str, Any]) -> bytes:
    from core.i18n import tr

    loc = str(ticket.get("locale") or "uz")
    out = bytearray()
    out.extend(b"\x1b\x40")
    out.extend(b"\x1b\x61\x00")

    def w(s: str) -> None:
        out.extend(_thermal_ascii(s).encode("cp437", errors="replace"))
        out.extend(b"\n")

    w(f"{ticket.get('check_label', tr('receipt.check', loc))}  {ticket.get('datetime', '')}")
    logo_file = _find_logo_image(ticket)
    if logo_file:
        out.extend(_escpos_raster_image(logo_file, 160))
    out.extend(b"\x1b\x61\x01")  # center
    w(str(ticket.get("shop_name") or "DO'KON"))
    w(f"{tr('receipt.seller', loc)}: {ticket.get('seller_name') or ''}")
    if ticket.get("customer_line"):
        w(str(ticket["customer_line"]))
    out.extend(b"\x1b\x61\x00")
    w("-" * 32)
    w(
        f"{tr('receipt.product', loc):<10} "
        f"{tr('receipt.qty', loc):>4} "
        f"{tr('receipt.price', loc):>6} "
        f"{tr('receipt.total', loc):>6}"
    )
    w("-" * 32)
    items = ticket.get("items") or []
    for idx, it in enumerate(items):
        name = str(it.get("name") or "").strip()
        qty = str(it.get("qty") or "")
        price = str(it.get("price") or "")
        total = str(it.get("total") or "")
        # wrap name across 14 chars without truncating
        words = name.split()
        lines: list[str] = []
        cur = ""
        for wd in words:
            if not cur:
                cur = wd
            elif len(cur) + 1 + len(wd) <= 14:
                cur += " " + wd
            else:
                lines.append(cur)
                cur = wd
        if cur:
            lines.append(cur)
        if not lines:
            lines = [""]
        w(f"{lines[0]:<14} {qty:>4} {price:>6} {total:>6}")
        for extra in lines[1:]:
            w(f"{extra:<14}")
        if idx < len(items) - 1:
            w("- " * 16)
    w("-" * 32)
    som = tr("receipt.sum", loc)
    w(f"{tr('receipt.grand_total', loc)}: {ticket.get('total', '')} {som}")
    w(f"{tr('receipt.payment', loc)}: {ticket.get('payment_label', '')}")
    if ticket.get("cash_amount"):
        w(f"{tr('receipt.received', loc)}: {ticket['cash_amount']} {som}")
    if ticket.get("change_amount"):
        w(f"{tr('receipt.change', loc)}: {ticket['change_amount']} {som}")
    w("-" * 32)
    out.extend(b"\x1b\x61\x01")
    w(str(ticket.get("status_text") or tr("receipt.paid", loc)))
    for f in ticket.get("footer_lines") or [tr("receipt.thanks", loc)]:
        w(str(f))
    qr_tmp: str | None = None
    try:
        if ticket.get("qr_caption"):
            w(str(ticket["qr_caption"]))
        qr_tmp = _materialize_data_url_png(ticket.get("qr_image_data_url"))
        if qr_tmp:
            out.extend(_escpos_raster_image(qr_tmp, 200))
        elif ticket.get("market_url"):
            w(str(ticket["market_url"]))
    finally:
        if qr_tmp:
            try:
                os.unlink(qr_tmp)
            except OSError:
                pass
    w("-" * 32)
    out.extend(b"\n")
    out.extend(b"\x1d\x56\x42\x00")
    return bytes(out)


def build_escpos_text(lines: list[str], *, cut: bool = True) -> bytes:
    out = bytearray()
    out.extend(b"\x1b\x40")
    out.extend(b"\x1b\x61\x00")
    out.extend(b"\x1b\x32")
    for line in lines:
        out.extend(_thermal_ascii(line or "").encode("cp437", errors="replace"))
        out.extend(b"\n")
    out.extend(b"\n\n\n")
    if cut:
        out.extend(b"\x1d\x56\x42\x00")
    return bytes(out)


def print_raw_windows(printer_name: str, data: bytes) -> None:
    if sys.platform != "win32":
        raise RuntimeError("Faqat Windows da ishlaydi")
    if not data:
        return

    import ctypes
    from ctypes import wintypes

    winspool = ctypes.WinDLL("winspool.drv", use_last_error=True)

    class DOC_INFO_1(ctypes.Structure):
        _fields_ = [
            ("pDocName", wintypes.LPCWSTR),
            ("pOutputFile", wintypes.LPCWSTR),
            ("pDatatype", wintypes.LPCWSTR),
        ]

    h_printer = wintypes.HANDLE()
    if not winspool.OpenPrinterW(printer_name, ctypes.byref(h_printer), None):
        raise OSError(ctypes.get_last_error(), f"Printer topilmadi: {printer_name}")

    doc = DOC_INFO_1(ctypes.c_wchar_p("POS Chek"), None, ctypes.c_wchar_p("RAW"))
    try:
        job_id = winspool.StartDocPrinterW(h_printer, 1, ctypes.byref(doc))
        if not job_id:
            raise OSError(ctypes.get_last_error(), "StartDocPrinter (RAW) xatosi")
        try:
            if not winspool.StartPagePrinter(h_printer):
                raise OSError(ctypes.get_last_error(), "StartPagePrinter xatosi")
            written = wintypes.DWORD(0)
            buf = (ctypes.c_char * len(data)).from_buffer_copy(data)
            if not winspool.WritePrinter(h_printer, buf, len(data), ctypes.byref(written)):
                raise OSError(ctypes.get_last_error(), "WritePrinter xatosi")
            winspool.EndPagePrinter(h_printer)
        finally:
            winspool.EndDocPrinter(h_printer)
    finally:
        winspool.ClosePrinter(h_printer)


def print_ticket_gdi(printer_name: str, ticket: dict[str, Any], *, width_mm: int = 80) -> None:
    """Qoshida printer_windows.go GDI layout — vertikal chek."""
    if sys.platform != "win32":
        raise RuntimeError("Faqat Windows da ishlaydi")

    import ctypes
    from ctypes import wintypes

    gdi32 = ctypes.WinDLL("gdi32", use_last_error=True)
    winspool = ctypes.WinDLL("winspool.drv", use_last_error=True)

    class DOCINFOW(ctypes.Structure):
        _fields_ = [
            ("cbSize", ctypes.c_int),
            ("lpszDocName", wintypes.LPCWSTR),
            ("lpszOutput", wintypes.LPCWSTR),
            ("lpszDatatype", wintypes.LPCWSTR),
            ("fwType", ctypes.c_uint),
        ]

    class DEVMODEW(ctypes.Structure):
        _fields_ = [
            ("dmDeviceName", wintypes.WCHAR * 32),
            ("dmSpecVersion", wintypes.WORD),
            ("dmDriverVersion", wintypes.WORD),
            ("dmSize", wintypes.WORD),
            ("dmDriverExtra", wintypes.WORD),
            ("dmFields", wintypes.DWORD),
            ("dmOrientation", ctypes.c_short),
            ("dmPaperSize", ctypes.c_short),
            ("dmPaperLength", ctypes.c_short),
            ("dmPaperWidth", ctypes.c_short),
            ("dmScale", ctypes.c_short),
            ("dmCopies", ctypes.c_short),
            ("dmDefaultSource", ctypes.c_short),
            ("dmPrintQuality", ctypes.c_short),
            ("dmColor", ctypes.c_short),
            ("dmDuplex", ctypes.c_short),
            ("dmYResolution", ctypes.c_short),
            ("dmTTOption", ctypes.c_short),
            ("dmCollate", ctypes.c_short),
            ("dmFormName", wintypes.WCHAR * 32),
            ("dmLogPixels", wintypes.WORD),
            ("dmBitsPerPel", wintypes.DWORD),
            ("dmPelsWidth", wintypes.DWORD),
            ("dmPelsHeight", wintypes.DWORD),
            ("dmDisplayFlags", wintypes.DWORD),
            ("dmDisplayFrequency", wintypes.DWORD),
            ("dmICMMethod", wintypes.DWORD),
            ("dmICMIntent", wintypes.DWORD),
            ("dmMediaType", wintypes.DWORD),
            ("dmDitherType", wintypes.DWORD),
            ("dmReserved1", wintypes.DWORD),
            ("dmReserved2", wintypes.DWORD),
            ("dmPanningWidth", wintypes.DWORD),
            ("dmPanningHeight", wintypes.DWORD),
        ]

    class SIZE(ctypes.Structure):
        _fields_ = [("cx", ctypes.c_long), ("cy", ctypes.c_long)]

    DM_PAPERSIZE = 0x00000002
    DM_PAPERLENGTH = 0x00000004
    DM_PAPERWIDTH = 0x00000008
    DM_ORIENTATION = 0x00000001
    DM_OUT_BUFFER = 2
    DM_IN_BUFFER = 8
    DMPAPER_USER = 256
    DMORIENT_PORTRAIT = 1
    HORZRES = 8

    width_mm = 80 if width_mm >= 70 else 58
    length_tenths = _estimate_ticket_height_tenths(ticket, width_mm)
    width_tenths = width_mm * 10
    # Ikkinchi himoya: length har doim width dan katta
    if length_tenths <= width_tenths:
        length_tenths = width_tenths * 2 + 200

    h_printer = wintypes.HANDLE()
    if not winspool.OpenPrinterW(printer_name, ctypes.byref(h_printer), None):
        raise OSError(ctypes.get_last_error(), f"Printer topilmadi: {printer_name}")

    hdc = wintypes.HDC()
    try:
        p_device = ctypes.c_wchar_p(printer_name)
        needed = winspool.DocumentPropertiesW(0, h_printer, p_device, None, None, 0)
        if needed <= 0:
            raise OSError(ctypes.get_last_error(), "DocumentProperties o‘lchami olinmadi")

        raw = (ctypes.c_byte * needed)()
        if winspool.DocumentPropertiesW(0, h_printer, p_device, raw, None, DM_OUT_BUFFER) < 0:
            raise OSError(ctypes.get_last_error(), "DocumentProperties OUT xatosi")

        dm = ctypes.cast(raw, ctypes.POINTER(DEVMODEW)).contents
        dm.dmFields |= DM_ORIENTATION | DM_PAPERSIZE | DM_PAPERLENGTH | DM_PAPERWIDTH
        dm.dmOrientation = DMORIENT_PORTRAIT
        dm.dmPaperSize = DMPAPER_USER
        dm.dmPaperWidth = width_tenths
        dm.dmPaperLength = length_tenths

        winspool.DocumentPropertiesW(
            0, h_printer, p_device, raw, raw, DM_IN_BUFFER | DM_OUT_BUFFER
        )
        # Driver ba'zan qiymatlarni qayta yozadi — portraitni qayta majburlash
        dm = ctypes.cast(raw, ctypes.POINTER(DEVMODEW)).contents
        dm.dmFields |= DM_ORIENTATION | DM_PAPERSIZE | DM_PAPERLENGTH | DM_PAPERWIDTH
        dm.dmOrientation = DMORIENT_PORTRAIT
        dm.dmPaperSize = DMPAPER_USER
        dm.dmPaperWidth = width_tenths
        dm.dmPaperLength = length_tenths

        hdc = gdi32.CreateDCW("WINSPOOL", printer_name, None, raw)
        if not hdc:
            hdc = gdi32.CreateDCW("WINSPOOL", printer_name, None, None)
        if not hdc:
            raise OSError(ctypes.get_last_error(), "CreateDC xatosi")

        VERTRES = 10
        horz = int(gdi32.GetDeviceCaps(hdc, HORZRES) or 0)
        vert = int(gdi32.GetDeviceCaps(hdc, VERTRES) or 0)
        # Landscape DC → yonboshi chek. ESC/POS (RAW) ga o‘tish uchun xato.
        if horz > 0 and vert > 0 and horz > int(vert * 1.15):
            gdi32.DeleteDC(hdc)
            hdc = wintypes.HDC()
            raise RuntimeError(
                f"GDI landscape DC ({horz}x{vert}) — ESC/POS ga o‘tiladi"
            )

        di = DOCINFOW(
            ctypes.sizeof(DOCINFOW), ctypes.c_wchar_p("POS Chek"), None, None, 0
        )
        if gdi32.StartDocW(hdc, ctypes.byref(di)) <= 0:
            raise OSError(ctypes.get_last_error(), "StartDoc xatosi")

        try:
            if gdi32.StartPage(hdc) <= 0:
                raise OSError(ctypes.get_last_error(), "StartPage xatosi")

            width = int(gdi32.GetDeviceCaps(hdc, HORZRES) or 0)
            if width <= 0:
                width = 576 if width_mm >= 70 else 384

            def make_font(size: int, bold: bool = False) -> int:
                return gdi32.CreateFontW(
                    -size,
                    0,
                    0,
                    0,
                    700 if bold else 400,
                    0,
                    0,
                    0,
                    1,
                    0,
                    0,
                    4,
                    0,
                    "Arial",
                )

            fonts = {
                "sm": make_font(20, False),
                "n": make_font(24, False),
                "nb": make_font(24, True),
                "lg": make_font(32, True),
                "title": make_font(36, True),
            }

            def text_w(text: str) -> int:
                u16 = ctypes.create_unicode_buffer(text)
                sz = SIZE()
                gdi32.GetTextExtentPoint32W(hdc, u16, max(1, len(u16) - 1), ctypes.byref(sz))
                return int(sz.cx)

            def draw(x: int, y: int, text: str) -> None:
                u16 = ctypes.create_unicode_buffer(text if text else " ")
                gdi32.TextOutW(hdc, x, y, u16, max(1, len(u16) - 1))

            def sel(key: str) -> None:
                gdi32.SelectObject(hdc, fonts[key])

            def line(y: int) -> None:
                gdi32.MoveToEx(hdc, 10, y, None)
                gdi32.LineTo(hdc, width - 10, y)

            def dash(y: int) -> None:
                x = 10
                while x < width - 10:
                    x_end = min(x + 12, width - 10)
                    gdi32.MoveToEx(hdc, x, y, None)
                    gdi32.LineTo(hdc, x_end, y)
                    x += 20

            def thin_dash(y: int) -> None:
                old = gdi32.SelectObject(hdc, hpen_thin)
                x = 10
                while x < width - 10:
                    x_end = min(x + 5, width - 10)
                    gdi32.MoveToEx(hdc, x, y, None)
                    gdi32.LineTo(hdc, x_end, y)
                    x += 10
                gdi32.SelectObject(hdc, old)

            hpen = gdi32.CreatePen(0, 2, 0)
            hpen_thin = gdi32.CreatePen(0, 1, 0)
            old_pen = gdi32.SelectObject(hdc, hpen)

            from core.i18n import tr as _tr

            loc = str(ticket.get("locale") or "uz")
            som = _tr("receipt.sum", loc)

            # Yuqori bo‘shliq — termal golovka birinchi qatorni kesib tashlamasin
            y = 28
            sel("nb")
            draw(10, y, str(ticket.get("check_label") or _tr("receipt.check", loc)))
            dt = str(ticket.get("datetime") or "")
            draw(width - 10 - text_w(dt), y, dt)
            y += 38

            logo_file = _find_logo_image(ticket)
            if logo_file:
                logo_w, logo_h = _calc_logo_size(logo_file, width, ticket.get("logo_width_percent"))
                logo_x = (width - logo_w) // 2
                _draw_gdi_image(gdi32, hdc, logo_file, logo_x, y, logo_w, logo_h)
                y += logo_h + 12

            sel("title")
            shop = str(ticket.get("shop_name") or "DO'KON")
            draw((width - text_w(shop)) // 2, y, shop)
            y += 45

            seller_name = str(ticket.get("seller_name") or "").strip()
            if seller_name:
                sel("n")
                seller = f"{_tr('receipt.seller', loc)}: {seller_name}"
                draw((width - text_w(seller)) // 2, y, seller)
                y += 32

            for extra in ticket.get("header_extra") or []:
                sel("sm")
                t = str(extra)
                draw((width - text_w(t)) // 2, y, t)
                y += 22

            if ticket.get("customer_line"):
                sel("sm")
                t = str(ticket["customer_line"])
                draw((width - text_w(t)) // 2, y, t)
                y += 28

            line(y)
            y += 12

            if ticket.get("show_items", True):
                sel("nb")
                is_80 = width >= 500
                col_name_x = 10
                col_name_w = int(width * 0.46) if is_80 else int(width * 0.42)
                col_qty_x = int(width * 0.52) if is_80 else int(width * 0.46)
                col_price_x = int(width * 0.68) if is_80 else int(width * 0.64)

                lbl_prod = _tr("receipt.product", loc)
                lbl_qty = _tr("receipt.qty", loc)
                lbl_price = _tr("receipt.price", loc)
                lbl_tot = _tr("receipt.total", loc)
                draw(col_name_x, y, lbl_prod)
                draw(col_qty_x, y, lbl_qty)
                draw(col_price_x, y, lbl_price)
                jw = text_w(lbl_tot)
                draw(width - 10 - jw, y, lbl_tot)
                y += 30
                line(y)
                y += 12

                def wrap_gdi_text(txt: str, max_px: int) -> list[str]:
                    txt = (txt or "").strip()
                    if not txt:
                        return [""]
                    words = txt.split()
                    lines: list[str] = []
                    cur_line: list[str] = []
                    for w in words:
                        cand = " ".join(cur_line + [w])
                        if text_w(cand) <= max_px:
                            cur_line.append(w)
                        else:
                            if cur_line:
                                lines.append(" ".join(cur_line))
                                cur_line = [w]
                            else:
                                sub = ""
                                for ch in w:
                                    if text_w(sub + ch) <= max_px:
                                        sub += ch
                                    else:
                                        if sub:
                                            lines.append(sub)
                                        sub = ch
                                if sub:
                                    cur_line = [sub]
                    if cur_line:
                        lines.append(" ".join(cur_line))
                    return lines or [""]

                sel("n")
                line_h = 26
                items = ticket.get("items") or []
                for idx, it in enumerate(items):
                    name = str(it.get("name") or "")
                    qty_str = str(it.get("qty") or "")
                    price_str = str(it.get("price") or "")
                    tot_str = str(it.get("total") or "")

                    name_lines = wrap_gdi_text(name, col_name_w)

                    draw(col_name_x, y, name_lines[0])
                    draw(col_qty_x, y, qty_str)
                    draw(col_price_x, y, price_str)
                    draw(width - 10 - text_w(tot_str), y, tot_str)

                    for extra_line in name_lines[1:]:
                        y += line_h
                        draw(col_name_x, y, extra_line)

                    y += line_h + 3

                    if idx < len(items) - 1:
                        thin_dash(y)
                        y += 7

                line(y)
                y += 14

            if ticket.get("show_totals", True):
                sel("lg")
                draw(10, y, f"{_tr('receipt.grand_total', loc)}:")
                tot = f"{ticket.get('total', '')} {som}"
                draw(width - 10 - text_w(tot), y, tot)
                y += 45

                sel("n")
                draw(10, y, f"{_tr('receipt.payment', loc)}:")
                pl = str(ticket.get("payment_label") or "")
                draw(width - 10 - text_w(pl), y, pl)
                y += 32

                if ticket.get("discount"):
                    draw(10, y, f"{_tr('receipt.discount', loc)}:")
                    d = f"{ticket['discount']} {som}"
                    draw(width - 10 - text_w(d), y, d)
                    y += 28
                if ticket.get("cash_amount"):
                    draw(10, y, f"{_tr('receipt.received', loc)}:")
                    d = f"{ticket['cash_amount']} {som}"
                    draw(width - 10 - text_w(d), y, d)
                    y += 32
                if ticket.get("card_amount"):
                    draw(10, y, f"{_tr('receipt.card', loc)}:")
                    d = f"{ticket['card_amount']} {som}"
                    draw(width - 10 - text_w(d), y, d)
                    y += 32
                if ticket.get("change_amount"):
                    draw(10, y, f"{_tr('receipt.change', loc)}:")
                    d = f"{ticket['change_amount']} {som}"
                    draw(width - 10 - text_w(d), y, d)
                    y += 32

            line(y)
            y += 16

            sel("nb")
            st = str(ticket.get("status_text") or _tr("receipt.paid", loc))
            draw((width - text_w(st)) // 2, y, st)
            y += 30

            sel("n")
            for f in ticket.get("footer_lines") or [_tr("receipt.thanks", loc)]:
                t = str(f)
                draw((width - text_w(t)) // 2, y, t)
                y += 28

            qr_tmp: str | None = None
            try:
                caption = str(ticket.get("qr_caption") or "").strip()
                if caption and (ticket.get("qr_image_data_url") or ticket.get("market_url")):
                    sel("sm")
                    # caption uzun bo‘lsa qisqa qatorlarga
                    words = caption.split()
                    lines_c: list[str] = []
                    cur = ""
                    max_c = 28 if width >= 500 else 20
                    for wd in words:
                        if not cur:
                            cur = wd
                        elif len(cur) + 1 + len(wd) <= max_c:
                            cur += " " + wd
                        else:
                            lines_c.append(cur)
                            cur = wd
                    if cur:
                        lines_c.append(cur)
                    for ln in lines_c or [caption]:
                        draw((width - text_w(ln)) // 2, y, ln)
                        y += 24

                qr_tmp = _materialize_data_url_png(ticket.get("qr_image_data_url"))
                if qr_tmp:
                    qr_side = max(120, min(int(width * 0.42), 220))
                    qr_x = (width - qr_side) // 2
                    _draw_gdi_image(gdi32, hdc, qr_tmp, qr_x, y, qr_side, qr_side)
                    y += qr_side + 12
                elif ticket.get("market_url"):
                    sel("sm")
                    mu = str(ticket["market_url"])
                    draw((width - text_w(mu)) // 2, y, mu)
                    y += 24
            finally:
                if qr_tmp:
                    try:
                        os.unlink(qr_tmp)
                    except OSError:
                        pass

            y += 4
            dash(y)
            # Tear-bar gacha bo‘sh lenta — kesish chizig‘i tishlarga chiqadi
            y += 24

            gdi32.SelectObject(hdc, old_pen)
            gdi32.DeleteObject(hpen)
            gdi32.DeleteObject(hpen_thin)
            for f in fonts.values():
                gdi32.DeleteObject(f)

            if gdi32.EndPage(hdc) <= 0:
                raise OSError(ctypes.get_last_error(), "EndPage xatosi")
        finally:
            gdi32.EndDoc(hdc)
    finally:
        if hdc:
            gdi32.DeleteDC(hdc)
        winspool.ClosePrinter(h_printer)


def print_preview_lines(
    lines: list[dict[str, Any]] | list[str],
    *,
    printer_name: str | None = None,
    paper_width_mm: int | None = None,
    ticket: dict[str, Any] | None = None,
) -> str:
    name = (printer_name or DEFAULT_PRINTER).strip() or DEFAULT_PRINTER
    width = paper_width_mm or DEFAULT_WIDTH_MM
    errors: list[str] = []

    if ticket:
        try:
            print_ticket_gdi(name, ticket, width_mm=width)
            return name
        except Exception as exc:  # noqa: BLE001
            errors.append(f"GDI: {exc}")
        try:
            print_raw_windows(name, build_escpos_from_ticket(ticket))
            return name
        except Exception as exc:  # noqa: BLE001
            errors.append(f"ESC/POS: {exc}")

    text_lines = _text_lines(lines)
    if text_lines:
        try:
            print_raw_windows(name, build_escpos_text(text_lines))
            return name
        except Exception as exc:  # noqa: BLE001
            errors.append(f"RAW lines: {exc}")

    raise RuntimeError(" | ".join(errors) if errors else "Chop qilish uchun ma’lumot yo‘q")
