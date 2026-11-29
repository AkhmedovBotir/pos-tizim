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
npm install
npm run dev               # http://localhost:5173 → API https://api.chek24.uz
```

API: `src/shared/lib/config.ts` → `https://api.chek24.uz` (env yo‘q).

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

Gateway: `https://api.chek24.uz` (`src/shared/lib/config.ts`, env yo‘q)

- Auth: `/auth/login`, `/auth/me`, `/auth/admins`
- Tenant: `/tenant/tenants`, modul ruxsat
- Catalog: `/catalog/categories`, `/catalog/products`

## UI

Oq + emerald/teal. Sidebar ekranda qotadi; menyu ko‘p bo‘lsa sidebar ichida scroll.
