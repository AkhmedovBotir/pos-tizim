#!/usr/bin/env python3
"""Backend ishga tushirish (faqat Python).

Misollar:
  python run.py                # Gateway + barcha 5 mikroservisni avtomatik ishga tushiradi (:8000)
  python run.py gateway        # Gateway + barcha 5 mikroservisni avtomatik ishga tushiradi (:8000)
  python run.py all            # Gateway + barcha 5 mikroservisni avtomatik ishga tushiradi (:8000)
  python run.py auth           # Faqat auth-service (:8001)
  python run.py tenant         # Faqat tenant-service (:8002)
  python run.py catalog        # Faqat catalog-service (:8003)
  python run.py inventory      # Faqat inventory-service (:8004)
  python run.py sales          # Faqat sales-service (:8005)
  python run.py create-admin "Super Admin" "+998901234567" admin secret123
  python run.py import-categories
  python run.py clear-categories
  python run.py load-categories
  python run.py import-products
  python run.py clear-products
  python run.py load-products
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def run_uvicorn(app_dir: Path, port: int, reload_enabled: bool = True) -> int:
    cmd = [
        sys.executable,
        "-m",
        "uvicorn",
        "main:app",
        "--host",
        "0.0.0.0",
        "--port",
        str(port),
    ]
    if reload_enabled:
        cmd.append("--reload")
    return subprocess.call(cmd, cwd=app_dir)


def main() -> int:
    cmd = sys.argv[1].lower() if len(sys.argv) >= 2 else "gateway"

    if cmd in {"gateway", "all", "start", "serve"}:
        # Gateway lifespan ichida barcha 5 mikroservisni (8001..8005) avtomatik ishga tushiradi.
        return run_uvicorn(ROOT / "gateway", 8000, reload_enabled=False)

    if cmd == "auth":
        return run_uvicorn(ROOT / "services" / "auth-service", 8001)

    if cmd == "tenant":
        return run_uvicorn(ROOT / "services" / "tenant-service", 8002)

    if cmd == "catalog":
        return run_uvicorn(ROOT / "services" / "catalog-service", 8003)

    if cmd == "inventory":
        return run_uvicorn(ROOT / "services" / "inventory-service", 8004)

    if cmd == "sales":
        return run_uvicorn(ROOT / "services" / "sales-service", 8005)

    if cmd == "create-admin":
        script = ROOT / "scripts" / "create_admin.py"
        return subprocess.call([sys.executable, str(script), *sys.argv[2:]], cwd=ROOT)

    if cmd in {"import-categories", "import_categories"}:
        script = ROOT / "scripts" / "import_categories_from_excel.py"
        return subprocess.call([sys.executable, str(script), *sys.argv[2:]], cwd=ROOT)

    if cmd in {"clear-categories", "clear_categories"}:
        script = ROOT / "scripts" / "clear_categories.py"
        return subprocess.call([sys.executable, str(script), *sys.argv[2:]], cwd=ROOT)

    if cmd in {"load-categories", "load_categories"}:
        script = ROOT / "scripts" / "load_categories_sql.py"
        return subprocess.call([sys.executable, str(script), *sys.argv[2:]], cwd=ROOT)

    if cmd in {"import-products", "import_products"}:
        script = ROOT / "scripts" / "import_products_from_excel.py"
        return subprocess.call([sys.executable, str(script), *sys.argv[2:]], cwd=ROOT)

    if cmd in {"clear-products", "clear_products"}:
        script = ROOT / "scripts" / "clear_products.py"
        return subprocess.call([sys.executable, str(script), *sys.argv[2:]], cwd=ROOT)

    if cmd in {"load-products", "load_products"}:
        script = ROOT / "scripts" / "load_products_sql.py"
        return subprocess.call([sys.executable, str(script), *sys.argv[2:]], cwd=ROOT)

    print(__doc__)
    print(f"Noma'lum buyruq: {cmd}")
    print(
        "Buyruqlar: gateway | all | auth | tenant | catalog | inventory | sales | create-admin | "
        "import-categories | clear-categories | load-categories | "
        "import-products | clear-products | load-products"
    )
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
