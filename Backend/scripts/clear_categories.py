#!/usr/bin/env python3
"""pos_catalog dagi categories / subcategories ni tozalash.

  python scripts/clear_categories.py
  python run.py clear-categories
"""

from __future__ import annotations

import sys
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "catalog-service"))

from dotenv import load_dotenv

load_dotenv(ROOT / ".env")

import psycopg2
from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT

from core.config import settings
from core.database import init_db


def main() -> int:
    init_db()
    raw = settings.database_url.replace("postgresql+psycopg2://", "postgresql://", 1)
    parsed = urlparse(raw)
    conn = psycopg2.connect(
        host=parsed.hostname or "localhost",
        port=parsed.port or 5432,
        user=unquote(parsed.username or "postgres"),
        password=unquote(parsed.password or ""),
        dbname=(parsed.path or "/pos_catalog").lstrip("/") or "pos_catalog",
        options="-c client_encoding=UTF8",
    )
    try:
        conn.set_isolation_level(ISOLATION_LEVEL_AUTOCOMMIT)
        with conn.cursor() as cur:
            cur.execute("TRUNCATE TABLE subcategories RESTART IDENTITY CASCADE")
            cur.execute("TRUNCATE TABLE categories RESTART IDENTITY CASCADE")
            cur.execute("SELECT COUNT(*) FROM categories")
            c = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM subcategories")
            s = cur.fetchone()[0]
        print(f"Tozalandi. categories={c}, subcategories={s}")
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
