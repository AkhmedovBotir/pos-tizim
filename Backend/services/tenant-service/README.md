# Tenant Service (`:8002`)

Do‘konlar (tenants), modul ruxsatlari, xodimlar, rollar, filiallar, store login/sessiya.

Gateway: `/tenant/...` → `http://127.0.0.1:8002/...`

## Ishga tushirish

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python run.py tenant
```

DB: `TENANT_DB_NAME` (default `pos_tenant`).

## Asosiy imkoniyatlar

- Tenant CRUD + `modules: string[]` (masalan `"01"`, `"20"`)
- Store login: telefon + parol (`/tenants/login`)
- `/tenants/me` — sessiya (actor, modules, branches, active_branch)
- Xodimlar + rollar (modul maskasi)
- Multi-filial (modul 11): branches, `X-Branch-Id`

## Tuzilma

```text
main.py
core/
tenants/     # do‘kon + login/me + modules
employees/
roles/
branches/
```

## Tenant maydonlari

`name`, `phone`, `city`, `address`, `status` (`active`|`trial`|`inactive`), `modules`, parol (hash).
