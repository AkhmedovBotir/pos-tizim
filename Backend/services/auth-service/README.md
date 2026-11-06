# Auth Service (`:8001`)

Platforma adminlari: login, JWT, adminlar CRUD.

Gateway: `/auth/...` → `http://127.0.0.1:8001/...`

## Ishga tushirish

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python run.py auth
```

DB: `AUTH_DB_NAME` (default `pos_auth`).

## Endpointlar (asosiy)

| Method | Path | Izoh |
|--------|------|------|
| POST | `/login` | username + password → JWT |
| GET | `/me` | Joriy admin |
| GET/POST | `/admins` | Ro‘yxat / yaratish |
| PUT/DELETE | `/admins/{id}` | Yangilash / o‘chirish |
| GET | `/health` | Health |

## Tuzilma

```text
main.py
core/       # config, database, security
auth/       # /login, /me
admins/     # CRUD
```

Birinchi admin: `python run.py create-admin ...` (backend ildizidan).
