# Backend (Microservices)

Python **FastAPI** + PostgreSQL. Faqat Python — Node.js/npm yo‘q.

Kirish nuqtasi: **API Gateway** `http://localhost:8000`  
Frontend so‘rovlar: `/auth/...`, `/tenant/...`, `/catalog/...`, `/inventory/...`, `/sales/...`

## Servislar

| Servis | Port | DB | Vazifa |
|--------|------|-----|--------|
| gateway | 8000 | — | Proxy |
| auth-service | 8001 | `pos_auth` | Admin login, adminlar CRUD |
| tenant-service | 8002 | `pos_tenant` | Do‘konlar, xodimlar, rollar, filiallar, modul ruxsat |
| catalog-service | 8003 | `pos_catalog` | Kategoriya, mahsulot, MXIK, media |
| inventory-service | 8004 | `pos_inventory` | Ombor, kirim, yetkazib beruvchi, ta’minot |
| sales-service | 8005 | `pos_sales` | Smena, savdo, nasiya, hisobot, e-chek, oflayn sync, … |

## O‘rnatish

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
docker compose up -d
```

`docker-compose.yml` Postgres: user **`pos`**, password **`pos_secret`**, port **5432**.  
`.env` dagi `DB_USER` / `DB_PASSWORD` shu bilan bir xil bo‘lsin.

Init skript DB yaratadi: `infra/init-databases.sql`.

## Ishga tushirish

```powershell
cd backend
.\.venv\Scripts\Activate.ps1

# Barchasi (alohida oynalar)
.\scripts\run-all-services.ps1

# Yoki birma-bir
python run.py auth
python run.py tenant
python run.py catalog
python run.py inventory
python run.py sales
python run.py gateway
```

Health: http://localhost:8000/health · http://localhost:8001/health · …

### Birinchi admin

```powershell
python run.py create-admin "Super Admin" "+998901234567" admin secret123
```

### MXIK Excel import (katalog)

Fayl: `backend/catalog-excel-tartiblangan.xlsx` (mavjud bo‘lsa)

```powershell
python run.py import-categories
python run.py load-categories
python run.py import-products
python run.py load-products
```

## Gateway marshrutlari

```text
GET/POST/...  /{service}/{path}
  service ∈ auth | tenant | catalog | inventory | sales
```

Misollar:

- `POST /auth/login`
- `GET /tenant/tenants/me`
- `GET /catalog/products`
- `GET /inventory/stock`
- `POST /sales/sales`

## sales-service ichidagi domenlar

| Prefiks (gateway orqali `/sales/...`) | Modul / maqsad |
|---------------------------------------|----------------|
| `/shifts` | Smena (05) |
| `/sales` | Kassa savdo (01), `client_uuid` oflayn idempotentlik (20) |
| `/returns` | Qaytarish (17) |
| `/customers`, credit | Nasiya (02) |
| `/loyalty` | Sodiqlik (08) |
| `/reports` | Hisobot (07) |
| `/finance` | Xarajat / sof foyda (10) |
| `/payroll` | Ish haqi / KPI (13) |
| `/motivation` | Kassir reyting (18) |
| `/ereceipt` | Elektron chek (15) |
| `/devices` | Uskunalar (22, qisman) |
| `/reservations`, `/market` | Bron (26), vitrina |
| `/audit` | Audit (14) |

## Papka tuzilmasi

```text
backend/
├── run.py                 # uvicorn ishga tushirish
├── requirements.txt
├── .env.example
├── docker-compose.yml
├── gateway/               # :8000
├── infra/init-databases.sql
├── scripts/               # create_admin, import/load, run-all-services.ps1
└── services/
    ├── auth-service/
    ├── tenant-service/
    ├── catalog-service/
    ├── inventory-service/
    └── sales-service/
```

Har bir servis: `main.py`, `core/` (config, database), domen paketlar (`models` / `schemas` / `service` / `router`).

## Muhim

- Maxfiy ma’lumotlar: `.env` commit qilinmasin (`JWT_SECRET`, DB parol).
- Servislar o‘zaro HTTP: masalan sales → inventory (ombordan ayirish), sales → tenant (`/tenants/me`).
- Jadval ustunlari: `create_all` + ba’zi servislarda `migrate_columns()` (masalan sales `client_uuid`).
