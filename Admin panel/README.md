# Admin Panel

Platforma egasi paneli: adminlar, do‘konlar (tenant), katalog, modul ruxsatlari.

## Stack

- React 19 + TypeScript + Vite (`:5173`)
- Tailwind CSS v4 + Framer Motion
- `lucide-react` / `react-icons`
- Electron (desktop) + Capacitor (mobil)
- Arxitektura: **modular monolith** (`src/modules/*`, `src/shared/*`, `src/app/*`)

## Papka

```text
src/
  app/           # layout (Sidebar sticky), router
  modules/       # auth, dashboard, admins, tenants, categories, products, module-access, settings
  shared/        # api, ui, auth, posModules (30 modul katalogi + status/icon)
electron/
capacitor.config.ts
```

## Ishga tushirish

```powershell
cd admin-panel
copy .env.example .env    # VITE_API_URL=http://localhost:8000
npm install
npm run dev               # http://localhost:5173
```

Backend kerak: `auth` + `tenant` + `catalog` + `gateway` (kamida). To‘liq: `backend\scripts\run-all-services.ps1`.

Birinchi login (backenddan yaratilgan):

```text
username: admin
password: secret123
```

```powershell
cd ../backend
.\.venv\Scripts\Activate.ps1
python run.py create-admin "Super Admin" "+998901234567" admin secret123
```

## Skriptlar

| Script | Vazifa |
|--------|--------|
| `dev` | Web |
| `build` | Production |
| `electron:dev` | Vite + Electron |
| `electron:build` | Windows installer |
| `cap:sync` / `cap:android` / `cap:ios` | Mobil |

## Sahifalar

| Yo‘l | Vazifa |
|------|--------|
| `/login` | Admin login |
| `/` | Dashboard |
| `/admins` | Adminlar CRUD |
| `/tenants` | Do‘konlar CRUD + modul ochish |
| `/categories` | Katalog kategoriyalar |
| `/products` | Mahsulotlar / MXIK |
| `/modules` | 30 modul holati (done / partial / pending) |
| `/settings` | Sozlamalar |

## API

Gateway: `VITE_API_URL` (default `http://localhost:8000`)

- Auth: `/auth/login`, `/auth/me`, `/auth/admins`
- Tenant: `/tenant/tenants`, modul ruxsat
- Catalog: `/catalog/categories`, `/catalog/products`

## UI

Oq + emerald/teal. Sidebar ekranda qotadi; menyu ko‘p bo‘lsa sidebar ichida scroll.
