# Sales Service (`:8005`)

Savdo domenining asosiy servisi: smena, kassa, nasiya, hisobot, e-chek, motivatsiya, oflayn sync va boshqalar.

Gateway: `/sales/...` → `http://127.0.0.1:8005/...`

## Ishga tushirish

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python run.py sales
```

DB: `SALES_DB_NAME` (default `pos_sales`).

## Paketlar (router prefikslari)

| Paket | Prefiks | Modul |
|-------|---------|-------|
| shifts | `/shifts` | 05 |
| sales | `/sales` | 01 (+ `client_uuid` → 20) |
| returns | `/returns` | 17 |
| credit | (customers / credit) | 02 |
| loyalty | `/loyalty` | 08 |
| reports | `/reports` | 07 |
| finance | `/finance` | 10 |
| payroll | `/payroll` | 13 |
| motivation | `/motivation` | 18 |
| ereceipt | `/ereceipt` | 15 |
| devices | `/devices` | 22 |
| reservations | `/reservations` | 26 |
| market | `/market`, public | vitrina |
| audit | `/audit` | 14 |

Media: `/media` (e-chek logo va h.k.).

## Oflayn sync

`Sale.client_uuid` + unique `(tenant_id, client_uuid)` — takroriy sync xavfsiz.  
Store IndexedDB navbatdan `POST /sales` yuboradi.

## Tuzilma

```text
main.py
core/          # config, database (+ migrate_columns)
shifts|sales|returns|credit|loyalty|reports|
finance|payroll|motivation|ereceipt|devices|
reservations|market|audit/
media/
```

Boshqa servislar: inventory (consume/restore stock), tenant (`/tenants/me` orqali modul tekshiruvi).
