"""
POS Print Agent — Chrome/web dan oynasiz avto-chek (Xprinter).

Kassa PCda: start.bat  (yoki install_autostart.bat — Windows ochilganda)
Frontend: POST http://127.0.0.1:17325/print
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import uvicorn

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

# Monorepo: store-panel/print-agent → POS system/backend/...
for root in (HERE.parent.parent, HERE.parents[2] if len(HERE.parents) > 2 else HERE):
    sales = root / "backend" / "services" / "sales-service"
    if sales.is_dir() and str(sales) not in sys.path:
        sys.path.insert(0, str(sales))
        break

PORT = int(os.environ.get("POS_PRINT_AGENT_PORT", "17325"))
DEFAULT_PRINTER = os.environ.get("ERECEIPT_PRINTER_NAME", "Xprinter XP-365B")

app = FastAPI(title="POS Print Agent", version="1.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def private_network_access(request: Request, call_next):  # type: ignore[no-untyped-def]
    """Chrome: https://store.chek24.uz → http://127.0.0.1 (Private Network Access)."""
    if request.method == "OPTIONS" and request.headers.get(
        "access-control-request-private-network"
    ):
        return Response(
            status_code=204,
            headers={
                "Access-Control-Allow-Origin": request.headers.get("origin") or "*",
                "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
                "Access-Control-Allow-Headers": request.headers.get(
                    "access-control-request-headers", "*"
                ),
                "Access-Control-Allow-Private-Network": "true",
            },
        )
    response = await call_next(request)
    response.headers["Access-Control-Allow-Private-Network"] = "true"
    return response


class PrintJob(BaseModel):
    paper_width_mm: int = Field(default=80, ge=40, le=120)
    printer_name: str | None = None
    ticket: dict[str, Any] | None = None
    lines: list[dict[str, Any]] = Field(default_factory=list)
    plain_text: str | None = None


class PrintResult(BaseModel):
    ok: bool
    printer: str | None = None
    detail: str | None = None


def _print_fn():
    try:
        from windows_print import print_preview_lines  # type: ignore

        return print_preview_lines
    except Exception:
        from ereceipt.windows_print import print_preview_lines  # type: ignore

        return print_preview_lines


def _list_windows_printers() -> list[dict[str, Any]]:
    """Windows printerlar (PowerShell) — web dropdown uchun."""
    if sys.platform != "win32":
        return []
    import json
    import subprocess

    ps = (
        "$ErrorActionPreference='SilentlyContinue';"
        "Get-CimInstance Win32_Printer |"
        " Select-Object Name,DriverName,PortName,Default |"
        " ConvertTo-Json -Compress"
    )
    try:
        proc = subprocess.run(
            ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", ps],
            capture_output=True,
            text=True,
            timeout=15,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        raw = (proc.stdout or "").strip()
        if not raw:
            return []
        parsed = json.loads(raw)
        if isinstance(parsed, dict):
            parsed = [parsed]
        out: list[dict[str, Any]] = []
        for row in parsed:
            name = str(row.get("Name") or "").strip()
            if not name:
                continue
            out.append(
                {
                    "name": name,
                    "displayName": name,
                    "description": str(row.get("DriverName") or ""),
                    "isDefault": bool(row.get("Default") or row.get("isDefault")),
                }
            )
        return out
    except Exception:
        return []


@app.get("/health")
def health() -> dict[str, Any]:
    printers = _list_windows_printers()
    default = next((p["name"] for p in printers if p.get("isDefault")), None) or DEFAULT_PRINTER
    return {
        "ok": True,
        "service": "pos-print-agent",
        "version": "1.2.0",
        "port": PORT,
        "default_printer": default,
        "printer_count": len(printers),
        "platform": sys.platform,
    }


@app.get("/printers")
def printers() -> dict[str, Any]:
    if sys.platform != "win32":
        return {"ok": False, "printers": [], "detail": "Faqat Windows"}
    list_ = _list_windows_printers()
    return {"ok": True, "printers": list_, "default_printer": DEFAULT_PRINTER}


@app.post("/print", response_model=PrintResult)
def print_job(payload: PrintJob) -> PrintResult:
    if sys.platform != "win32":
        return PrintResult(ok=False, detail="Faqat Windows da ishlaydi")

    ticket = payload.ticket
    lines: list[dict[str, Any]] = list(payload.lines or [])
    if not ticket and not lines and payload.plain_text:
        lines = [{"kind": "text", "text": row} for row in payload.plain_text.splitlines()]
    if not ticket and not lines:
        return PrintResult(ok=False, detail="Chop uchun ma'lumot yo'q")

    try:
        print_preview_lines = _print_fn()
        printer = print_preview_lines(
            lines,
            printer_name=(payload.printer_name or "").strip() or DEFAULT_PRINTER,
            paper_width_mm=payload.paper_width_mm,
            ticket=ticket,
        )
        return PrintResult(ok=True, printer=printer, detail="Chop yuborildi")
    except Exception as exc:  # noqa: BLE001
        return PrintResult(ok=False, detail=str(exc))


def main() -> None:
    print("=" * 50)
    print("  POS AVTO-CHEK AGENT")
    print(f"  http://127.0.0.1:{PORT}")
    print(f"  Printer: {DEFAULT_PRINTER}")
    print("  Bu oynani yopmang — avto-chek ishlashi uchun kerak")
    print("=" * 50)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="info")


if __name__ == "__main__":
    main()
