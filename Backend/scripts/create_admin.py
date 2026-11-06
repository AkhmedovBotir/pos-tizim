#!/usr/bin/env python3
"""Birinchi (yoki keyingi) platforma adminini yaratish.

Misollar:
  python scripts/create_admin.py "Super Admin" "+998901234567" admin secret123
"""

from __future__ import annotations

import argparse
import getpass
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUTH_DIR = ROOT / "services" / "auth-service"
sys.path.insert(0, str(AUTH_DIR))

from admins.service import AdminService  # noqa: E402
from core.database import SessionLocal, init_db  # noqa: E402


def prompt(label: str, *, secret: bool = False, default: str | None = None) -> str:
    hint = f" [{default}]" if default else ""
    while True:
        raw = getpass.getpass(f"{label}{hint}: ") if secret else input(f"{label}{hint}: ")
        value = (raw or default or "").strip()
        if value:
            return value
        print("Qiymat bo‘sh bo‘lmasligi kerak.")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="POS platform admin yaratish")
    parser.add_argument("--name", default=os.getenv("ADMIN_NAME"))
    parser.add_argument("--phone", default=os.getenv("ADMIN_PHONE"))
    parser.add_argument("--username", default=os.getenv("ADMIN_USERNAME"))
    parser.add_argument("--password", default=os.getenv("ADMIN_PASSWORD"))
    parser.add_argument("positional", nargs="*", help="name phone username password")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    pos = args.positional or []

    name = args.name or (pos[0] if len(pos) > 0 else None) or prompt("Ism")
    phone = args.phone or (pos[1] if len(pos) > 1 else None) or prompt("Telefon", default="+998")
    username = args.username or (pos[2] if len(pos) > 2 else None) or prompt("Username", default="admin")
    password = args.password or (pos[3] if len(pos) > 3 else None) or prompt("Parol", secret=True)

    if len(password) < 6:
        print("Parol kamida 6 belgidan iborat bo‘lishi kerak.")
        return 1

    init_db()
    db = SessionLocal()
    try:
        admin = AdminService(db).create_seed_admin(
            name=name,
            phone=phone,
            username=username,
            password=password,
        )
        print("Admin yaratildi:")
        print(f"  id:       {admin.id}")
        print(f"  name:     {admin.name}")
        print(f"  phone:    {admin.phone}")
        print(f"  username: {admin.username}")
        return 0
    except ValueError as exc:
        print(f"Xato: {exc}")
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
