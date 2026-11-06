-- POS Catalog — kategoriya / subkategoriya
-- Manba: catalog-excel-tartiblangan.xlsx
--   Kategoriya     = Pozitsiya nomi   (Excel col 3)
--   Subkategoriya  = Subpozitsiya nomi (Excel col 4)
--
-- DB yaratish (bir marta):
--   CREATE DATABASE pos_catalog;
--
-- Ishlatish:
--   psql -U postgres -d pos_catalog -f scripts/sql/catalog_categories.sql
-- Keyin data:
--   python run.py import-categories
--   psql -U postgres -d pos_catalog -f scripts/sql/catalog_categories_data.sql

CREATE TABLE IF NOT EXISTS categories (
    id              SERIAL PRIMARY KEY,
    name            TEXT NOT NULL,
    code            VARCHAR(64) UNIQUE,
    description     TEXT,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subcategories (
    id              SERIAL PRIMARY KEY,
    category_id     INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    code            VARCHAR(64),
    description     TEXT,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_subcategory_category_name UNIQUE (category_id, name)
);

-- code bo‘yicha unique (NULL ruxsat — PostgreSQL da bir nechta NULL mumkin)
CREATE UNIQUE INDEX IF NOT EXISTS uq_subcategory_category_code
    ON subcategories (category_id, code)
    WHERE code IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_categories_code ON categories (code);
CREATE INDEX IF NOT EXISTS ix_subcategories_category_id ON subcategories (category_id);
CREATE INDEX IF NOT EXISTS ix_subcategories_code ON subcategories (code);

-- Mavjud jadvalda name uzunligini yangilash
ALTER TABLE categories ALTER COLUMN name TYPE TEXT;
ALTER TABLE subcategories ALTER COLUMN name TYPE TEXT;
