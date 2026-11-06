# API Gateway (`:8000`)

Yagona kirish: frontend faqat gateway ga ulanadi; ichki servislarga proxy.

## Ishga tushirish

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python run.py gateway
```

## Xarita

| Prefiks | Upstream |
|---------|----------|
| `/auth/...` | `:8001` |
| `/tenant/...` | `:8002` |
| `/catalog/...` | `:8003` |
| `/inventory/...` | `:8004` |
| `/sales/...` | `:8005` |

```text
GET  /health
GET  /
ANY  /{service}/{path:path}
```

Noma’lum `service` → 404. Upstream o‘chiq → 502 `Service unavailable`.

CORS: developmentda `*`. Timeout: catalog/sales media uchun kengaytirilgan.
