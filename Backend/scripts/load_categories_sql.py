#!/usr/bin/env python3
"""catalog_categories_data.sql ni pos_catalog ga yuklash.

Misollar:
  python scripts/load_categories_sql.py
  python scripts/load_categories_sql.py --sql scripts/sql/catalog_categories_data.sql
  python run.py load-categories
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
CATALOG_DIR = ROOT / "services" / "catalog-service"
sys.path.insert(0, str(CATALOG_DIR))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(ROOT / ".env")

import psycopg2  # noqa: E402
from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT  # noqa: E402

from core.config import settings  # noqa: E402
from core.database import init_db  # noqa: E402


def ensure_database() -> None:
    """pos_catalog yo‘q bo‘lsa yaratadi + jadvallar + DEFAULT."""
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
            cur.execute("ALTER TABLE categories ALTER COLUMN name TYPE TEXT")
            cur.execute("ALTER TABLE subcategories ALTER COLUMN name TYPE TEXT")
            cur.execute(
                "ALTER TABLE categories ALTER COLUMN created_at SET DEFAULT NOW()"
            )
            cur.execute(
                "ALTER TABLE categories ALTER COLUMN updated_at SET DEFAULT NOW()"
            )
            cur.execute(
                "ALTER TABLE subcategories ALTER COLUMN created_at SET DEFAULT NOW()"
            )
            cur.execute(
                "ALTER TABLE subcategories ALTER COLUMN updated_at SET DEFAULT NOW()"
            )
    finally:
        conn.close()
    print(f"DB tayyor: {settings.database_url.split('@')[-1]}")


def run_sql_file(sql_path: Path) -> None:
    if not sql_path.exists():
        raise SystemExit(f"SQL topilmadi: {sql_path}")

    sql = sql_path.read_text(encoding="utf-8")
    print(f"Yuklanmoqda: {sql_path} ({sql_path.stat().st_size / 1024 / 1024:.2f} MB)")

    # SQLAlchemy URL → psycopg2 DSN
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
        # Faylda BEGIN/COMMIT bor — bitta skript sifatida bajariladi
        conn.set_session(autocommit=False)
        with conn.cursor() as cur:
            cur.execute(sql)
        conn.commit()
        print("OK: categories / subcategories yuklandi.")

        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) FROM categories")
            cats = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM subcategories")
            subs = cur.fetchone()[0]
        print(f"Natija: {cats} kategoriya, {subs} subkategoriya")
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def parse_args() -> argparse.Namespace:
    default_sql = ROOT / "scripts" / "sql" / "catalog_categories_data.sql"
    parser = argparse.ArgumentParser(description="SQL data → pos_catalog")
    parser.add_argument(
        "--sql",
        type=Path,
        default=Path(os.getenv("CATEGORIES_SQL", str(default_sql))),
        help="catalog_categories_data.sql yo‘li",
    )
    parser.add_argument(
        "--schema",
        type=Path,
        default=ROOT / "scripts" / "sql" / "catalog_categories.sql",
        help="Avval sxema SQL (ixtiyoriy)",
    )
    parser.add_argument(
        "--with-schema",
        action="store_true",
        help="Avval catalog_categories.sql ni ham ishga tushirish",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    ensure_database()

    if args.with_schema and args.schema.exists():
        print(f"Sxema: {args.schema}")
        # Sxema faylida CREATE INDEX / ALTER — autocommit qulayroq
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
                cur.execute(args.schema.read_text(encoding="utf-8"))
            print("Sxema OK")
        finally:
            conn.close()

    run_sql_file(args.sql)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
