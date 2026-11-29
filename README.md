# POS System

O‘zbekiston bozori uchun POS: **Admin Panel** + **Store Panel** + **FastAPI mikroservislar** + PostgreSQL.

## Arxitektura

```text
admin-panel  (:5173) ──┐
                       ├──► gateway :8000 ──► auth / tenant / catalog / inventory / sales
store-panel  (:5174) ──┘
```

| Qism | Stack | Arxitektura |
|------|--------|-------------|
| `admin-panel/` | React 19 + Vite + Tailwind v4 + Framer + Electron + Capacitor | Modular monolith |
| `store-panel/` | xuddi shu + TipTap (e-chek) | Modular monolith |
| `backend/` | Python FastAPI + PostgreSQL (DB per service) | Microservices |
| `docs/` | Modul ketma-ketligi va holat | — |

**Mantiq:** Admin do‘konga modul ochadi → `tenant-service` saqlaydi → Store Panel faqat ochiq modullarni menyuda ko‘rsatadi.

## Tez start

### 1) PostgreSQL

```powershell
cd backend
docker compose up -d
```

DB lar: `pos_auth`, `pos_tenant`, `pos_catalog`, `pos_inventory`, `pos_sales`  
Docker user/parol: `pos` / `pos_secret` (`.env` bilan moslashtiring).

### 2) Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env

# Barcha servislar (alohida oynalar)
.\scripts\run-all-services.ps1

# Yoki qo‘lda:
# python run.py auth | tenant | catalog | inventory | sales | gateway
```

Birinchi platforma admini:

```powershell
python run.py create-admin "Super Admin" "+998901234567" admin secret123
```

Gateway health: http://localhost:8000/health

### 3) Frontend

```powershell
cd admin-panel
copy .env.example .env   # VITE_API_URL=http://localhost:8000
npm install
npm run dev              # http://localhost:5173

cd ..\store-panel
copy .env.example .env
npm install
npm run dev              # http://localhost:5174
```

| Panel | Login |
|-------|--------|
| Admin | `admin` / `secret123` (yuqoridagi create-admin) |
| Store | Admin yaratgan do‘kon **telefon + parol** |

Desktop: `npm run electron:dev` · Mobil: `npm run cap:sync`

## Modul holati (qisqa)

**18 done / 2 partial / 7 pending** (27 modul; 09/12/21 retired). Batafsil: [`docs/modules-implementation-order.json`](docs/modules-implementation-order.json).

Tayyor: savdo, nasiya, ombor, katalog, smena, xodimlar, hisobot, sodiqlik, moliya, filial, ish haqi, audit, qaytarish, motivatsiya, oflayn, yetkazib beruvchi, Telegram, bron.

Qisman: e-chek (15), uskunalar (22).

Rejada (store yo‘q): BNPL (16), etiketka (19), dinamik narx (25), AI 27–30.

## Papkalar

```text
POS system/
├── admin-panel/     # Platforma: adminlar, do‘konlar, katalog, modul ruxsat
├── store-panel/     # Do‘kon: kassa va ochiq modullar
├── backend/         # gateway + mikroservislar
├── docs/            # Modul reja / holat
└── .cursor/rules/   # Cursor agent qoidalari
```

Har bir asosiy papkada o‘z `README.md` bor.

## Cursor Rules

`.cursor/rules/`: `project-core`, `frontend`, `backend`, `fullstack`, `tester`, `cybersecurity`, `ux-ui-designer`, `mobile-dev`.
