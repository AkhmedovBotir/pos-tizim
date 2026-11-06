#!/usr/bin/env python3
"""catalog_products_data.csv ni pos_catalog.products ga yuklash.

Subkategoriya: CSV dagi subcategory_code → subcategories.code.
Kategoriyalar oldindan yuklangan bo‘lishi kerak.

Misollar:
  python scripts/load_products_sql.py
  python run.py load-products
"""

from __future__ import annotations

import argparse
import csv
import os
import sys
import tempfile
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "catalog-service"))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(ROOT / ".env")

import psycopg2  # noqa: E402
from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT  # noqa: E402

from core.config import settings  # noqa: E402
from core.database import init_db  # noqa: E402

COPY_COLUMNS = [
    "mxik_code",
    "name",
    "barcode",
    "brand",
    "attribute",
    "subcategory_id",
    "unit_group",
    "unit",
    "package",
    "recommended_unit_group",
    "recommended_unit",
    "privilege_id",
    "is_active",
]


def connect():
    raw = settings.database_url.replace("postgresql+psycopg2://", "postgresql://", 1)
    parsed = urlparse(raw)
    return psycopg2.connect(
        host=parsed.hostname or "localhost",
        port=parsed.port or 5432,
        user=unquote(parsed.username or "postgres"),
        password=unquote(parsed.password or ""),
        dbname=(parsed.path or "/pos_catalog").lstrip("/") or "pos_catalog",
        options="-c client_encoding=UTF8",
    )


def empty_to_null(value: str | None) -> str:
    if value is None:
        return r"\N"
    text = value.strip()
    return r"\N" if text == "" else text.replace("\\", "\\\\").replace("\t", " ").replace("\n", " ")


def load_csv(csv_path: Path) -> None:
    if not csv_path.exists():
        raise SystemExit(
            f"CSV topilmadi: {csv_path}\nAvval: python run.py import-products"
        )

    print(f"DB tayyorlash: {settings.database_url.split('@')[-1]}")
    init_db()

    conn = connect()
    try:
        conn.set_isolation_level(ISOLATION_LEVEL_AUTOCOMMIT)
        with conn.cursor() as cur:
            cur.execute(
                "SELECT COUNT(*) FROM subcategories"
            )
            sub_total = cur.fetchone()[0]
            if sub_total == 0:
                raise SystemExit(
                    "subcategories bo‘sh. Avval: python run.py load-categories"
                )
            cur.execute("SELECT id, code FROM subcategories WHERE code IS NOT NULL")
            code_map = {str(code): int(pid) for pid, code in cur.fetchall() if code}
        print(f"Subkategoriya code xaritasi: {len(code_map)} ta")

        size_mb = csv_path.stat().st_size / (1024 * 1024)
        print(f"Yuklanmoqda: {csv_path} ({size_mb:.2f} MB)")

        linked = 0
        unlinked = 0
        total = 0
        tmp_path: str | None = None

        try:
            with tempfile.NamedTemporaryFile(
                mode="w",
                encoding="utf-8",
                newline="\n",
                delete=False,
                suffix=".tsv",
            ) as tmp:
                tmp_path = tmp.name
                with csv_path.open("r", encoding="utf-8", newline="") as fh:
                    reader = csv.DictReader(fh)
                    for row in reader:
                        total += 1
                        sub_code = (row.get("subcategory_code") or "").strip()
                        sub_id = code_map.get(sub_code) if sub_code else None
                        if sub_id is not None:
                            linked += 1
                        else:
                            unlinked += 1

                        values = [
                            empty_to_null(row.get("mxik_code")),
                            empty_to_null(row.get("name")),
                            empty_to_null(row.get("barcode")),
                            empty_to_null(row.get("brand")),
                            empty_to_null(row.get("attribute")),
                            str(sub_id) if sub_id is not None else r"\N",
                            empty_to_null(row.get("unit_group")),
                            empty_to_null(row.get("unit")),
                            empty_to_null(row.get("package")),
                            empty_to_null(row.get("recommended_unit_group")),
                            empty_to_null(row.get("recommended_unit")),
                            empty_to_null(row.get("privilege_id")),
                            "t"
                            if (row.get("is_active") or "true").lower()
                            in {"1", "true", "t", "yes"}
                            else "f",
                        ]
                        tmp.write("\t".join(values) + "\n")

                        if total % 100000 == 0:
                            print(f"  ... {total} qator tayyorlandi")

            with conn.cursor() as cur:
                cur.execute(
                    "ALTER TABLE products ALTER COLUMN created_at SET DEFAULT NOW()"
                )
                cur.execute(
                    "ALTER TABLE products ALTER COLUMN updated_at SET DEFAULT NOW()"
                )
                cur.execute("TRUNCATE TABLE products RESTART IDENTITY CASCADE")
                cols = ", ".join(COPY_COLUMNS)
                with open(tmp_path, "r", encoding="utf-8") as data_fh:
                    cur.copy_expert(
                        f"COPY products ({cols}) FROM STDIN WITH (FORMAT text, NULL '\\N')",
                        data_fh,
                    )
                cur.execute(
                    "SELECT setval(pg_get_serial_sequence('products', 'id'), "
                    "(SELECT COALESCE(MAX(id), 1) FROM products))"
                )
                cur.execute("SELECT COUNT(*) FROM products")
                count = cur.fetchone()[0]

            print(
                f"OK: {count} mahsulot yuklandi "
                f"(sub bog‘langan: {linked}, bog‘lanmagan: {unlinked})"
            )
        finally:
            if tmp_path and os.path.exists(tmp_path):
                os.unlink(tmp_path)
    finally:
        conn.close()


def parse_args() -> argparse.Namespace:
    default_csv = ROOT / "scripts" / "sql" / "catalog_products_data.csv"
    parser = argparse.ArgumentParser(description="Products CSV → pos_catalog")
    parser.add_argument("--csv", type=Path, default=default_csv)
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    load_csv(args.csv)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
