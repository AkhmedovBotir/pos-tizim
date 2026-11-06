#!/usr/bin/env python3
"""Excel MXIK → kategoriya/subkategoriya SQL fayli (va ixtiyoriy DB import).

Mapping (birlashtirilgan):
  Sinf nomi          → Category   (o‘xshash pozitsiyalar bir sinfda)
  Subpozitsiya nomi  → Subcategory (shu sinf ostida yig‘iladi)

Misollar:
  python scripts/import_categories_from_excel.py
  python scripts/import_categories_from_excel.py --sql-out scripts/sql/catalog_categories_data.sql
  python scripts/import_categories_from_excel.py --to-db
  python scripts/import_categories_from_excel.py --dry-run --limit 5000
"""

from __future__ import annotations

import argparse
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG_DIR = ROOT / "services" / "catalog-service"
sys.path.insert(0, str(CATALOG_DIR))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(ROOT / ".env")

from openpyxl import load_workbook  # noqa: E402

# Excel ustunlari (0-based)
COL_SINF = 1  # Sinf nomi → kategoriya (birlashtirish kaliti)
COL_POSITION = 2  # Pozitsiya (fallback agar sinf bo‘sh)
COL_SUBPOSITION = 3  # Subpozitsiya → subkategoriya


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
        return (code or None), (name or text)
    return None, text


def sql_str(value: str | None) -> str:
    if value is None:
        return "NULL"
    return "'" + value.replace("'", "''") + "'"


def collect_from_excel(
    excel_path: Path,
    *,
    limit: int | None = None,
) -> dict[str, dict]:
    """Sinf bo‘yicha kategoriyalarni birlashtiradi; subpozitsiyalarni ichiga yig‘adi."""
    print(f"Excel o‘qilmoqda: {excel_path}")
    print("Mapping: Sinf → kategoriya (birlashtirish), Subpozitsiya → subkategoriya")
    wb = load_workbook(excel_path, read_only=True, data_only=True)
    if "Mahsulotlar" not in wb.sheetnames:
        raise SystemExit(f"'Mahsulotlar' varag‘i topilmadi. Bor: {wb.sheetnames}")
    ws = wb["Mahsulotlar"]

    tree: dict[str, dict] = {}
    rows_read = 0
    skipped = 0

    for i, row in enumerate(ws.iter_rows(values_only=True), start=1):
        if i == 1:
            continue
        rows_read += 1
        if limit is not None and rows_read > limit:
            break

        sinf_code, sinf_name = split_code_name(row[COL_SINF] if len(row) > COL_SINF else None)
        pos_code, pos_name = split_code_name(
            row[COL_POSITION] if len(row) > COL_POSITION else None
        )
        sub_code, sub_name = split_code_name(
            row[COL_SUBPOSITION] if len(row) > COL_SUBPOSITION else None
        )

        # Kategoriya = Sinf; bo‘sh bo‘lsa Pozitsiya (fallback)
        cat_code = sinf_code or pos_code
        cat_name = sinf_name or pos_name
        if not cat_name:
            skipped += 1
            continue

        cat_key = cat_code or f"name:{cat_name.lower()}"
        if cat_key not in tree:
            tree[cat_key] = {"code": cat_code, "name": cat_name, "subs": {}}

        # DB unique: (category_id, name) — bir xil nom turli code bilan kelmasin
        def add_sub(code: str | None, name: str) -> None:
            name_key = name.strip().lower()
            if not name_key:
                return
            existing = tree[cat_key]["subs"].get(name_key)
            if existing is None:
                tree[cat_key]["subs"][name_key] = {"code": code, "name": name}
            elif code and not existing["code"]:
                existing["code"] = code

        if sub_name:
            add_sub(sub_code, sub_name)
        elif pos_name and (pos_code != cat_code or pos_name != cat_name):
            # Subpozitsiya bo‘sh — pozitsiyani sub sifatida saqlash (yo‘qotmaslik)
            if (pos_code or f"name:{pos_name.lower()}") != cat_key:
                add_sub(pos_code, pos_name)

        if rows_read % 50000 == 0:
            print(f"  ... {rows_read} qator o‘qildi, {len(tree)} kategoriya")

    wb.close()
    sub_total = sum(len(v["subs"]) for v in tree.values())
    avg = (sub_total / len(tree)) if tree else 0
    print(
        f"Tayyor: {rows_read} qator, {len(tree)} kategoriya, "
        f"{sub_total} subkategoriya (o‘rtacha {avg:.1f} sub/kat), "
        f"o‘tkazib yuborilgan: {skipped}"
    )
    return tree


def write_sql_file(tree: dict[str, dict], out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc).isoformat()
    cats = sorted(tree.items(), key=lambda x: (x[1]["code"] or "", x[1]["name"]))

    lines: list[str] = [
        "-- Auto-generated from catalog-excel-tartiblangan.xlsx",
        f"-- Generated at: {now}",
        "-- Mapping: Sinf → categories (birlashtirilgan), Subpozitsiya → subcategories",
        f"-- Counts: {len(cats)} categories, "
        f"{sum(len(v['subs']) for _, v in cats)} subcategories",
        "--",
        "-- Ishlatish:",
        "--   python run.py load-categories",
        "",
        "BEGIN;",
        "",
        "-- Name uzunligi (MXIK nomlari uzun bo‘lishi mumkin)",
        "ALTER TABLE categories ALTER COLUMN name TYPE TEXT;",
        "ALTER TABLE subcategories ALTER COLUMN name TYPE TEXT;",
        "",
        "TRUNCATE TABLE subcategories RESTART IDENTITY CASCADE;",
        "TRUNCATE TABLE categories RESTART IDENTITY CASCADE;",
        "",
    ]

    # Temporary map: code/key → insert order id (1-based after restart identity)
    cat_id_by_key: dict[str, int] = {}

    lines.append("-- ===== categories =====")
    for idx, (key, cat) in enumerate(cats, start=1):
        cat_id_by_key[key] = idx
        lines.append(
            "INSERT INTO categories "
            "(id, name, code, description, sort_order, is_active, created_at, updated_at) VALUES ("
            f"{idx}, {sql_str(cat['name'])}, {sql_str(cat['code'])}, NULL, {idx}, TRUE, NOW(), NOW());"
        )

    lines.append("")
    lines.append("SELECT setval(pg_get_serial_sequence('categories', 'id'), "
                 "(SELECT COALESCE(MAX(id), 1) FROM categories));")
    lines.append("")
    lines.append("-- ===== subcategories =====")

    sub_id = 0
    for key, cat in cats:
        parent_id = cat_id_by_key[key]
        subs = sorted(cat["subs"].items(), key=lambda x: (x[1]["code"] or "", x[1]["name"]))
        for sort_order, (_sk, sub) in enumerate(subs, start=1):
            sub_id += 1
            lines.append(
                "INSERT INTO subcategories "
                "(id, category_id, name, code, description, sort_order, is_active, "
                "created_at, updated_at) VALUES ("
                f"{sub_id}, {parent_id}, {sql_str(sub['name'])}, {sql_str(sub['code'])}, "
                f"NULL, {sort_order}, TRUE, NOW(), NOW());"
            )

    lines.append("")
    lines.append(
        "SELECT setval(pg_get_serial_sequence('subcategories', 'id'), "
        "(SELECT COALESCE(MAX(id), 1) FROM subcategories));"
    )
    lines.append("")
    lines.append("COMMIT;")
    lines.append("")

    out_path.write_text("\n".join(lines), encoding="utf-8")
    size_mb = out_path.stat().st_size / (1024 * 1024)
    print(f"SQL yozildi: {out_path} ({size_mb:.2f} MB, {len(cats)} cat, {sub_id} sub)")


def import_to_db(tree: dict[str, dict], *, dry_run: bool = False) -> None:
    from sqlalchemy import select, text
    from sqlalchemy.orm import selectinload

    from categories.models import Category, Subcategory
    from core.database import SessionLocal, init_db, engine

    init_db()
    # Ensure column width
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE categories ALTER COLUMN name TYPE VARCHAR(500)"))
        conn.execute(text("ALTER TABLE subcategories ALTER COLUMN name TYPE VARCHAR(500)"))

    db = SessionLocal()
    created_cats = 0
    created_subs = 0
    skipped_cats = 0
    skipped_subs = 0

    try:
        existing_cats = {
            c.code: c
            for c in db.scalars(
                select(Category)
                .options(selectinload(Category.subcategories))
                .where(Category.code.is_not(None))
            ).all()
            if c.code
        }
        existing_by_name = {
            c.name.lower(): c
            for c in db.scalars(
                select(Category).options(selectinload(Category.subcategories))
            ).all()
        }

        sort_cat = 0
        for _key, cat_data in sorted(
            tree.items(),
            key=lambda x: (x[1]["code"] or "", x[1]["name"]),
        ):
            sort_cat += 1
            code = cat_data["code"]
            name = cat_data["name"]

            category = None
            if code and code in existing_cats:
                category = existing_cats[code]
                skipped_cats += 1
            elif name.lower() in existing_by_name:
                category = existing_by_name[name.lower()]
                skipped_cats += 1
            else:
                if dry_run:
                    created_cats += 1
                    created_subs += len(cat_data["subs"])
                    continue
                use_code = code if not (code and code in existing_cats) else None
                category = Category(
                    name=name,
                    code=use_code,
                    sort_order=sort_cat,
                    is_active=True,
                )
                db.add(category)
                db.flush()
                if use_code:
                    existing_cats[use_code] = category
                existing_by_name[name.lower()] = category
                created_cats += 1

            if category is None:
                continue

            subs_list = list(category.subcategories) if category.id else []
            existing_subs = {s.code: s for s in subs_list if s.code}
            existing_sub_names = {s.name.lower(): s for s in subs_list}

            sort_sub = 0
            for _sk, sub_data in sorted(
                cat_data["subs"].items(),
                key=lambda x: (x[1]["code"] or "", x[1]["name"]),
            ):
                sort_sub += 1
                scode = sub_data["code"]
                sname = sub_data["name"]
                if (scode and scode in existing_subs) or sname.lower() in existing_sub_names:
                    skipped_subs += 1
                    continue
                if dry_run:
                    created_subs += 1
                    continue
                use_scode = scode if not (scode and scode in existing_subs) else None
                db.add(
                    Subcategory(
                        category_id=category.id,
                        name=sname,
                        code=use_scode,
                        sort_order=sort_sub,
                        is_active=True,
                    )
                )
                created_subs += 1

            if created_cats % 200 == 0 and not dry_run:
                db.commit()

        if not dry_run:
            db.commit()
        print(
            f"DB import: kategoriya +{created_cats} (skip {skipped_cats}), "
            f"sub +{created_subs} (skip {skipped_subs})"
            + (" [DRY-RUN]" if dry_run else "")
        )
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def parse_args() -> argparse.Namespace:
    default_excel = ROOT / "catalog-excel-tartiblangan.xlsx"
    default_sql = ROOT / "scripts" / "sql" / "catalog_categories_data.sql"
    parser = argparse.ArgumentParser(description="MXIK Excel → categories SQL / DB")
    parser.add_argument("--excel", type=Path, default=Path(os.getenv("CATALOG_EXCEL", str(default_excel))))
    parser.add_argument("--sql-out", type=Path, default=default_sql, help="SQL fayl yo‘li")
    parser.add_argument("--to-db", action="store_true", help="SQL o‘rniga to‘g‘ridan DB ga yozish")
    parser.add_argument("--no-sql", action="store_true", help="SQL fayl yozmaslik")
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    if not args.excel.exists():
        print(f"Excel topilmadi: {args.excel}")
        return 1

    tree = collect_from_excel(args.excel, limit=args.limit)

    if args.dry_run and not args.to_db:
        print(
            f"[dry-run] {len(tree)} kategoriya, "
            f"{sum(len(v['subs']) for v in tree.values())} sub — SQL/DB yozilmadi"
        )
        return 0

    if not args.no_sql and not args.to_db:
        write_sql_file(tree, args.sql_out)

    if args.to_db:
        import_to_db(tree, dry_run=args.dry_run)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
