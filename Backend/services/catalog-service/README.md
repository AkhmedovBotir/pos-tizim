# Catalog Service (`:8003`)

Kategoriyalar, subkategoriyalar, mahsulotlar (MXIK), rasmlar.

Gateway: `/catalog/...` → `http://127.0.0.1:8003/...`

## Ishga tushirish

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python run.py catalog
```

DB: `CATALOG_DB_NAME` (default `pos_catalog`).

## Asosiy

- Categories / subcategories CRUD
- Products CRUD + barcode, MXIK code, images (`/media`)
- Excel import skriptlari: `backend/scripts/import_*` + `load_*`

## Tuzilma

```text
main.py
core/
categories/
products/     # + storage (media)
```

Admin panel: `/categories`, `/products`. Store: modul 04 `/catalog`.
