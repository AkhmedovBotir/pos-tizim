# Inventory Service (`:8004`)

Ombor qoldig‘i, kirim (receipt), tuzatish, yetkazib beruvchilar, ta’minot buyurtmalari.

Gateway: `/inventory/...` → `http://127.0.0.1:8004/...`

## Ishga tushirish

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python run.py inventory
```

DB: `INVENTORY_DB_NAME` (default `pos_inventory`).

## Asosiy

| Prefiks | Vazifa |
|---------|--------|
| `/stock` | Qoldiq, lookup, adjust, filial |
| `/receipts` | Kirim |
| `/suppliers` | Yetkazib beruvchilar (23) |
| `/supply` | Ta’minot buyurtmalari (09) |
| internal | Sales-service omordan ayirish / restore |

## Tuzilma

```text
main.py
core/
stock/
suppliers/
supply/
```

Store: `/inventory`, `/suppliers`, `/supply`.
