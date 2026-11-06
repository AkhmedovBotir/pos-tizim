"""API Gateway — barcha mikroservislarga yagona kirish nuqtasi.

Gateway ishga tushganda barcha mikroservislar (auth, tenant, catalog, inventory, sales)
agar hali ishlamayotgan bo'lsa, avtomatik ravishda fonda ishga tushiriladi.
"""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
import os
from pathlib import Path
import socket
import subprocess
import sys

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware

BACKEND_ROOT = Path(__file__).resolve().parents[1]
SERVICES_DIR = BACKEND_ROOT / "services"

load_dotenv(BACKEND_ROOT / ".env")
load_dotenv(Path(__file__).resolve().parent / ".env", override=True)

DEFAULT_CORS_ORIGINS = (
    "http://localhost,https://localhost,http://127.0.0.1,https://127.0.0.1,"
    "capacitor://localhost,ionic://localhost,"
    "http://localhost:5173,http://localhost:5174,http://localhost:3000,http://localhost:8080,"
    "https://milliycrm.uz,https://api.milliycrm.uz,https://admin.milliycrm.uz,https://store.milliycrm.uz,"
    "http://milliycrm.uz,http://api.milliycrm.uz,http://admin.milliycrm.uz,http://store.milliycrm.uz"
)


def parse_cors_origins(raw: str) -> list[str]:
    origins: list[str] = []
    for item in raw.split(","):
        val = item.strip().rstrip("/")
        if not val:
            continue
        if val == "*" or "://" in val or val == "null":
            if val not in origins:
                origins.append(val)
        else:
            for scheme in ("https://", "http://"):
                full = f"{scheme}{val}"
                if full not in origins:
                    origins.append(full)
    return origins or ["*"]


CORS_ORIGINS = parse_cors_origins(os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS))

UPSTREAM_SERVICES: list[tuple[str, str, int]] = [
    ("auth", "auth-service", 8001),
    ("tenant", "tenant-service", 8002),
    ("catalog", "catalog-service", 8003),
    ("inventory", "inventory-service", 8004),
    ("sales", "sales-service", 8005),
]

SERVICE_MAP = {
    name: f"http://127.0.0.1:{port}" for name, _folder, port in UPSTREAM_SERVICES
}

_spawned_processes: dict[str, subprocess.Popen] = {}


def _is_port_open(host: str, port: int, timeout: float = 0.4) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(timeout)
        return sock.connect_ex((host, port)) == 0


def _start_microservice(name: str, folder: str, port: int) -> subprocess.Popen | None:
    service_dir = SERVICES_DIR / folder
    if not service_dir.exists():
        print(f"[gateway] Ogohlantirish: {service_dir} topilmadi", flush=True)
        return None

    if _is_port_open("127.0.0.1", port):
        print(f"[gateway] '{name}' servisi allaqachon 127.0.0.1:{port} da ishlamoqda", flush=True)
        return None

    cmd = [
        sys.executable,
        "-m",
        "uvicorn",
        "main:app",
        "--host",
        "127.0.0.1",
        "--port",
        str(port),
    ]
    env = os.environ.copy()
    env.setdefault("PYTHONIOENCODING", "utf-8")
    env.setdefault("PGCLIENTENCODING", "UTF8")

    print(f"[gateway] '{name}' servisi ishga tushirilmoqda -> 127.0.0.1:{port}", flush=True)
    proc = subprocess.Popen(cmd, cwd=str(service_dir), env=env)
    return proc


def _stop_spawned_services() -> None:
    if not _spawned_processes:
        return
    print("[gateway] Barcha mikroservislar to'xtatilmoqda...", flush=True)
    for name, proc in list(_spawned_processes.items()):
        if proc.poll() is None:
            try:
                proc.terminate()
            except Exception:
                pass
    for name, proc in list(_spawned_processes.items()):
        if proc.poll() is None:
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                try:
                    proc.kill()
                except Exception:
                    pass
    _spawned_processes.clear()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    auto_start = os.getenv("AUTO_START_SERVICES", "true").strip().lower() not in {
        "0",
        "false",
        "no",
    }
    if auto_start:
        for name, folder, port in UPSTREAM_SERVICES:
            proc = _start_microservice(name, folder, port)
            if proc is not None:
                _spawned_processes[name] = proc

        # Servislar portlari ochilishini qisqa kutish (maks 8 soniya)
        for _ in range(16):
            if all(_is_port_open("127.0.0.1", port) for _, _, port in UPSTREAM_SERVICES):
                break
            await asyncio.sleep(0.5)

        ready = [name for name, _, port in UPSTREAM_SERVICES if _is_port_open("127.0.0.1", port)]
        print(f"[gateway] Tayyor servislar ({len(ready)}/{len(UPSTREAM_SERVICES)}): {', '.join(ready)}", flush=True)

    try:
        yield
    finally:
        _stop_spawned_services()


app = FastAPI(title="POS API Gateway", version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1|.*\.milliycrm\.uz)(:\d+)?|capacitor://.*|ionic://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict:
    services_status = {
        name: ("up" if _is_port_open("127.0.0.1", port) else "down")
        for name, _, port in UPSTREAM_SERVICES
    }
    return {
        "status": "ok",
        "service": "gateway",
        "services": services_status,
    }


@app.get("/")
async def root() -> dict:
    return {
        "name": "POS API Gateway",
        "services": list(SERVICE_MAP.keys()),
        "docs": "/docs",
    }


@app.api_route("/{service}/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"])
async def proxy(service: str, path: str, request: Request) -> Response:
    base = SERVICE_MAP.get(service)
    if not base:
        raise HTTPException(status_code=404, detail=f"Unknown service: {service}")

    url = f"{base}/{path}"
    if request.url.query:
        url = f"{url}?{request.url.query}"

    body = await request.body()
    headers = {
        key: value
        for key, value in request.headers.items()
        if key.lower() not in {"host", "content-length"}
    }

    # Rasm yuklash uchun timeout kengaytirilgan
    timeout = 120.0 if service in {"catalog", "sales"} and (
        "logo" in path or "images" in path or "media" in path
    ) else (120.0 if service == "catalog" else 30.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        try:
            upstream = await client.request(
                request.method,
                url,
                content=body,
                headers=headers,
            )
        except httpx.ConnectError as exc:
            # Agar mikroservis to'xtab qolgan bo'lsa, avtomatik qayta ishga tushirib 1 marta urinib ko'ramiz
            svc_meta = next((item for item in UPSTREAM_SERVICES if item[0] == service), None)
            if svc_meta is not None:
                name, folder, port = svc_meta
                proc = _start_microservice(name, folder, port)
                if proc is not None:
                    _spawned_processes[name] = proc
                for _ in range(10):
                    if _is_port_open("127.0.0.1", port):
                        break
                    await asyncio.sleep(0.3)
                try:
                    upstream = await client.request(
                        request.method,
                        url,
                        content=body,
                        headers=headers,
                    )
                except httpx.ConnectError:
                    raise HTTPException(
                        status_code=502,
                        detail=f"Service unavailable: {service}",
                    ) from exc
            else:
                raise HTTPException(
                    status_code=502,
                    detail=f"Service unavailable: {service}",
                ) from exc

    gw_headers = {}
    if "content-disposition" in upstream.headers:
        gw_headers["content-disposition"] = upstream.headers["content-disposition"]
    return Response(
        content=upstream.content,
        status_code=upstream.status_code,
        media_type=upstream.headers.get("content-type"),
        headers=gw_headers,
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
