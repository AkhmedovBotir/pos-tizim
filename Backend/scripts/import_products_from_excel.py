#!/usr/bin/env python3
"""Excel MXIK → mahsulotlar CSV (keyin load-products).

Mapping:
  MXIK kodi / nomi     → mxik_code / name
  Shtrix-kodi          → barcode
  Brend / Atribut      → brand / attribute
  Subpozitsiya code    → subcategory_code (load vaqtida id ga bog‘lanadi)
  O‘lchov / qadoq / imtiyoz → unit_* / package / privilege_id

Misollar:
  python scripts/import_products_from_excel.py
  python run.py import-products
  python scripts/import_products_from_excel.py --limit 5000
"""

from __future__ import annotations

import argparse
import csv
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "catalog-service"))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(ROOT / ".env")

from openpyxl import load_workbook  # noqa: E402

COL_SUBPOSITION = 3
COL_BRAND = 4
COL_ATTR = 5
COL_MXIK = 6
COL_MXIK_NAME = 7
COL_BARCODE = 8
COL_UNIT_GROUP = 9
COL_UNIT = 10
COL_PACKAGE = 11
COL_REC_GROUP = 12
COL_REC_UNIT = 13
COL_PRIVILEGE = 14

CSV_FIELDS = [
    "mxik_code",
    "name",
    "barcode",
    "brand",
    "attribute",
    "subcategory_code",
    "unit_group",
    "unit",
    "package",
    "recommended_unit_group",
    "recommended_unit",
    "privilege_id",
    "is_active",
]


def split_code_name(raw: object) -> tuple[str | None, str]:
    if raw is None:
        return None, ""
    text = str(raw).strip()
    if not text or text == "---":
        return None, ""
    if "-" in text:
        code, name = text.split("-", 1)
        code = code.strip()
        name = name.strip()
        if name == "---":
            name = ""
        return (code or None), (name or text)
    return None, text


def cell_text(raw: object) -> str | None:
    if raw is None:
        return None
    text = str(raw).strip()
    if not text or text == "---":
        return None
    return text


def brand_name(raw: object) -> str | None:
    _code, name = split_code_name(raw)
    return name or None


def collect_and_write(excel_path: Path, out_path: Path, *, limit: int | None = None) -> int:
    print(f"Excel o‘qilmoqda: {excel_path}")
    wb = load_workbook(excel_path, read_only=True, data_only=True)
    if "Mahsulotlar" not in wb.sheetnames:
        raise SystemExit(f"'Mahsulotlar' varag‘i topilmadi. Bor: {wb.sheetnames}")
    ws = wb["Mahsulotlar"]

    out_path.parent.mkdir(parents=True, exist_ok=True)
    seen: set[str] = set()
    rows_read = 0
    written = 0
    skipped = 0
    dupes = 0

    with out_path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=CSV_FIELDS, extrasaction="ignore")
        writer.writeheader()

        for i, row in enumerate(ws.iter_rows(values_only=True), start=1):
            if i == 1:
                continue
            rows_read += 1
            if limit is not None and rows_read > limit:
                break

            mxik = cell_text(row[COL_MXIK] if len(row) > COL_MXIK else None)
            name = cell_text(row[COL_MXIK_NAME] if len(row) > COL_MXIK_NAME else None)
            if not mxik or not name:
                skipped += 1
                continue
            if mxik in seen:
                dupes += 1
                continue
            seen.add(mxik)

            sub_code, _sub_name = split_code_name(
                row[COL_SUBPOSITION] if len(row) > COL_SUBPOSITION else None
            )

            writer.writerow(
                {
                    "mxik_code": mxik,
                    "name": name,
                    "barcode": cell_text(row[COL_BARCODE] if len(row) > COL_BARCODE else None),
                    "brand": brand_name(row[COL_BRAND] if len(row) > COL_BRAND else None),
                    "attribute": cell_text(row[COL_ATTR] if len(row) > COL_ATTR else None),
                    "subcategory_code": sub_code or "",
                    "unit_group": cell_text(
                        row[COL_UNIT_GROUP] if len(row) > COL_UNIT_GROUP else None
                    ),
                    "unit": cell_text(row[COL_UNIT] if len(row) > COL_UNIT else None),
                    "package": cell_text(row[COL_PACKAGE] if len(row) > COL_PACKAGE else None),
                    "recommended_unit_group": cell_text(
                        row[COL_REC_GROUP] if len(row) > COL_REC_GROUP else None
                    ),
                    "recommended_unit": cell_text(
                        row[COL_REC_UNIT] if len(row) > COL_REC_UNIT else None
                    ),
                    "privilege_id": cell_text(
                        row[COL_PRIVILEGE] if len(row) > COL_PRIVILEGE else None
                    ),
                    "is_active": "true",
                }
            )
            written += 1

            if rows_read % 50000 == 0:
                print(f"  ... {rows_read} qator, {written} mahsulot")

    wb.close()

    meta = out_path.with_suffix(".meta.txt")
    meta.write_text(
        "\n".join(
            [
                f"generated_at={datetime.now(timezone.utc).isoformat()}",
                f"excel={excel_path}",
                f"rows_read={rows_read}",
                f"written={written}",
                f"skipped={skipped}",
                f"dupes={dupes}",
                "",
            ]
        ),
        encoding="utf-8",
    )

    size_mb = out_path.stat().st_size / (1024 * 1024)
    print(
        f"CSV yozildi: {out_path} ({size_mb:.2f} MB) — "
        f"{written} mahsulot (o‘qilgan {rows_read}, skip {skipped}, dupe {dupes})"
    )
    print("Keyingi: python run.py load-products")
    return written


def parse_args() -> argparse.Namespace:
    default_excel = ROOT / "catalog-excel-tartiblangan.xlsx"
    default_csv = ROOT / "scripts" / "sql" / "catalog_products_data.csv"
    parser = argparse.ArgumentParser(description="MXIK Excel → products CSV")
    parser.add_argument(
        "--excel",
        type=Path,
        default=Path(os.getenv("CATALOG_EXCEL", str(default_excel))),
    )
    parser.add_argument("--csv-out", type=Path, default=default_csv)
    parser.add_argument("--limit", type=int, default=None)
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    if not args.excel.exists():
        print(f"Excel topilmadi: {args.excel}")
        return 1
    collect_and_write(args.excel, args.csv_out, limit=args.limit)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
