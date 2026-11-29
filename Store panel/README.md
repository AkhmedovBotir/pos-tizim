# Store Panel (Savdo)

Do‘kon egasi / xodim paneli. Admin ochgan modullar menyuda chiqadi.

## Stack

- React 19 + TypeScript + Vite (`:5174`)
- Tailwind CSS v4 + Framer Motion + TipTap (e-chek muharriri)
- Electron + Capacitor
- **Modular monolith**: `src/modules/*`, `src/shared/*`, `src/app/*`
- Platform: `shared/lib/platform.ts` (web / electron / capacitor)

## Ishga tushirish

```powershell
cd store-panel
npm install
npm run dev               # http://localhost:5174 → API https://api.chek24.uz
```

API: `src/shared/lib/config.ts` → `https://api.chek24.uz` (env yo‘q).

### Login

Admin panelda yaratilgan do‘kon **telefon + parol**  
(yoki xodim login — tenant employee).

## Skriptlar

| Script | Vazifa |
|--------|--------|
| `dev` | Web `:5174` |
| `build` | Production |
| `electron:dev` | Desktop (kiosk print uchun foydali) |
| `electron:build` | Windows installer |
| `cap:sync` / `cap:android` / `cap:ios` | Mobil |

## Ochiq modullar (yo‘llar)

| ID | Yo‘l | Holat |
|----|------|--------|
| 01 | `/sales` | Savdo / kassa |
| 02 | `/credit` | Nasiya |
| 03 | `/inventory` | Ombor |
| 04 | `/catalog` | Katalog |
| 05 | `/shifts` | Smena |
| 06 | `/employees` | Xodimlar |
| 07 | `/reports` | Hisobot |
| 08 | `/customers` | Mijoz / sodiqlik |
| 10 | `/finance` | Moliya |
| 11 | `/branches` | Filiallar |
| 13 | `/payroll` | Ish haqi / KPI |
| 14 | `/audit` | Audit |
| 15 | `/receipts` | E-chek |
| 17 | `/returns` | Qaytarish |
| 18 | `/motivation` | Kassir reyting |
| 20 | `/offline` | Oflayn navbat / sync |
| 22 | `/devices` | Uskunalar (qisman) |
| 23 | `/suppliers` | Yetkazib beruvchilar |
| 26 | `/reservations` | Bron / oldindan buyurtma |
| — | `/settings` | Sozlamalar |
| qolgan | `/modules/:id` | Stub/partial UI (24); 16, 19, 25 + AI 27–30 — admin Rejada |

Modul ro‘yxati + icon: `src/shared/lib/posModules.ts`  
Holat: `docs/modules-implementation-order.json`

## Oflayn (modul 20)

- IndexedDB navbat (`shared/lib/offline`)
- Internet yo‘q / network xato → savdo navbatga
- Online qaytgach sync (`client_uuid` backendda)
- Banner + `/offline` sahifa

## API

Gateway orqali: `/tenant/...`, `/catalog/...`, `/inventory/...`, `/sales/...`

## UI

Oq + emerald/teal. Sidebar qotadi; ichida scroll. Modul menyularida icon bor.
