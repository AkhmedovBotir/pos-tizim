/** POS modullar katalogi — holat, tavsif, icon (docs/modules-implementation-order.json). */

import type { LucideIcon } from 'lucide-react'
import {
  Archive,
  BadgePercent,
  BarChart3,
  Bot,
  Brain,
  ClipboardList,
  CreditCard,
  Gift,
  Handshake,
  LineChart,
  MapPin,
  MonitorSmartphone,
  Package,
  PackageCheck,
  Receipt,
  RefreshCcw,
  ScanBarcode,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Tags,
  Truck,
  Users,
  UserStar,
  Wallet,
  WifiOff,
  Workflow,
} from 'lucide-react'

export type ModuleGroup = 'Operatsion' | 'Moliya' | 'Kengaytirish' | 'AI'

/** done = ishlaydi; partial = asosiy bor, ba’zi qism stub; pending = hali yo‘q */
export type ModuleStatus = 'done' | 'partial' | 'pending'

export type PosModule = {
  id: string
  name: string
  group: ModuleGroup
  status: ModuleStatus
  description: string
  icon: LucideIcon
  path?: string
}

export const MODULE_GROUP_META: Record<
  ModuleGroup,
  { title: string; blurb: string; accent: string }
> = {
  Operatsion: {
    title: 'Operatsion',
    blurb: 'Kundalik savdo: kassa, ombor, katalog, smena va xodimlar.',
    accent: 'emerald',
  },
  Moliya: {
    title: 'Moliya va boshqaruv',
    blurb: 'Hisobot, mijozlar, ta’minot, xarajat, filial va audit.',
    accent: 'sky',
  },
  Kengaytirish: {
    title: 'Kengaytirish',
    blurb: 'Chek, qaytarish, uskunalar, oflayn, e-commerce va botlar.',
    accent: 'violet',
  },
  AI: {
    title: 'Sun’iy intellekt',
    blurb: 'Bashorat, tavsiya, aqlli narx va oqim tahlili (keyingi bosqich).',
    accent: 'amber',
  },
}

export const POS_MODULES: PosModule[] = [
  // —— Operatsion ——
  {
    id: '01',
    name: 'Savdo va Kassa',
    group: 'Operatsion',
    status: 'done',
    path: '/sales',
    icon: ShoppingCart,
    description: 'Savat, naqd/karta/aralash/nasiya, omordan ayirish, smena bog‘lanishi.',
  },
  {
    id: '02',
    name: 'Qarz daftari va Nasiya',
    group: 'Operatsion',
    status: 'done',
    path: '/credit',
    icon: CreditCard,
    description: 'Mijoz qarz balansi, nasiya savdo, to‘lovlar va kassada nasiya.',
  },
  {
    id: '03',
    name: 'Omborxona',
    group: 'Operatsion',
    status: 'done',
    path: '/inventory',
    icon: Archive,
    description: 'Qoldiq, kirim/tuzatish, past qoldiq ogohlantirish; filial bo‘yicha.',
  },
  {
    id: '04',
    name: 'Mahsulotlar katalogi',
    group: 'Operatsion',
    status: 'done',
    path: '/catalog',
    icon: Package,
    description: 'Kategoriya, mahsulot CRUD, MXIK Excel; Admin katalog bilan uyg‘un.',
  },
  {
    id: '05',
    name: 'Smena boshqaruvi',
    group: 'Operatsion',
    status: 'done',
    path: '/shifts',
    icon: ClipboardList,
    description: 'Smena ochish/yopish, naqd kassa, farq va tarix.',
  },
  {
    id: '06',
    name: 'Xodimlarga rollar biriktirish',
    group: 'Operatsion',
    status: 'done',
    path: '/employees',
    icon: Users,
    description: 'Xodim CRUD, rollar, modul ruxsatlari va login.',
  },

  // —— Moliya ——
  {
    id: '07',
    name: 'Hisobotlar va tahlil',
    group: 'Moliya',
    status: 'done',
    path: '/reports',
    icon: BarChart3,
    description: 'Kunlik/summary, to‘lov kesimi, top mahsulotlar.',
  },
  {
    id: '08',
    name: 'Mijozlar va sodiqlik dasturi',
    group: 'Moliya',
    status: 'done',
    path: '/customers',
    icon: Gift,
    description: 'CRM, ball earn/redeem, kassada mijoz va ball.',
  },
  {
    id: '09',
    name: 'Ta’minot va buyurtmalarni rejalashtirish',
    group: 'Moliya',
    status: 'pending',
    path: '',
    icon: Truck,
    description: 'Omborxona uchun alohida ta’minot — hozirda talab qilinmagan.',
  },
  {
    id: '10',
    name: 'Moliya va xarajatlar boshqaruvi',
    group: 'Moliya',
    status: 'done',
    path: '/finance',
    icon: Wallet,
    description: 'Xarajat CRUD, kategoriya, sof foyda = savdo − xarajat.',
  },
  {
    id: '11',
    name: 'Multi-filial va markaziy boshqaruv',
    group: 'Moliya',
    status: 'done',
    path: '/branches',
    icon: MapPin,
    description: 'Filial CRUD, HQ, X-Branch-Id; ombor/smena/savdo filialga.',
  },
  {
    id: '12',
    name: 'E-commerce va onlayn integratsiya',
    group: 'Moliya',
    status: 'done',
    path: '/market',
    icon: ShoppingBag,
    description: 'Onlayn market shablonlari, internet-do‘kon va buyurtmalar qabuli.',
  },
  {
    id: '13',
    name: 'Ish haqi va KPI hisoblash',
    group: 'Moliya',
    status: 'done',
    path: '/payroll',
    icon: UserStar,
    description:
      'Xodimga: faqat oylik, faqat KPI yoki oylik+KPI. Davr bo‘yicha savdodan hisob.',
  },
  {
    id: '14',
    name: 'Audit va xavfsizlik',
    group: 'Moliya',
    status: 'done',
    path: '/audit',
    icon: ShieldCheck,
    description: 'Audit jurnal, bekor savdo, chegirma/smena farqi yozuvi.',
  },

  // —— Kengaytirish ——
  {
    id: '15',
    name: 'Elektron chek va xabarnoma',
    group: 'Kengaytirish',
    status: 'partial',
    path: '/receipts',
    icon: Receipt,
    description:
      'Shablon muharriri, logo, 58/80 mm, chop. SMS/Telegram hali stub; oynasiz chop Electron/kiosk.',
  },
  {
    id: '16',
    name: 'Muddatli to‘lov va bo‘lib to‘lash',
    group: 'Kengaytirish',
    status: 'done',
    path: '/installments',
    icon: BadgePercent,
    description: 'BNPL / muddatli to‘lov integratsiyasi, grafik va kalkulyator.',
  },
  {
    id: '17',
    name: 'Kafolat va qaytarishlar',
    group: 'Kengaytirish',
    status: 'done',
    path: '/returns',
    icon: RefreshCcw,
    description: 'Savdo tarixi, qisman/to‘liq vozvrat, omborga qaytarish.',
  },
  {
    id: '18',
    name: 'Kassir motivatsiyasi va reyting',
    group: 'Kengaytirish',
    status: 'done',
    path: '/motivation',
    icon: Sparkles,
    description:
      'Reyting jadvali, ball/daraja, kunlik-oylik maqsadlar va sozlamalar.',
  },
  {
    id: '19',
    name: 'Shtrix-kod generator va etiketka chop etish',
    group: 'Kengaytirish',
    status: 'done',
    path: '/barcodes',
    icon: ScanBarcode,
    description: 'Mahsulot etiketkasi, shtrix-kod generatsiya va chop etish.',
  },
  {
    id: '20',
    name: 'Oflayn rejim va ma’lumotlar sinxronlash',
    group: 'Kengaytirish',
    status: 'done',
    path: '/offline',
    icon: WifiOff,
    description:
      'IndexedDB navbat, oflayn savdo, stock kesh, online sync + client_uuid idempotentlik.',
  },
  {
    id: '21',
    name: 'Mobil kassa va inkassatsiya',
    group: 'Kengaytirish',
    status: 'done',
    path: '/mobile-pos',
    icon: MonitorSmartphone,
    description: 'Planshet/telefon POS, kuryerlar hisobi va inkassatsiya.',
  },
  {
    id: '22',
    name: 'Uskunalar integratsiyasi',
    group: 'Kengaytirish',
    status: 'partial',
    path: '/devices',
    icon: Workflow,
    description:
      'Printer/skaner: tanlash, USB sync, test. Tarozi, pul quti, mijoz displeyi — tez kunda.',
  },
  {
    id: '23',
    name: 'Yetkazib beruvchilar va kuryerlar',
    group: 'Kengaytirish',
    status: 'done',
    path: '/suppliers',
    icon: Handshake,
    description: 'Yetkazuvchi va kuryerlar CRUD, bron buyurtmalariga biriktirish va yetkazish.',
  },
  {
    id: '24',
    name: 'Telegram bot va shaxsiy kabinet',
    group: 'Kengaytirish',
    status: 'done',
    path: '/telegram',
    icon: Bot,
    description: 'Mijoz o‘zi qarz/buyurtmani tekshiradi, chek va xabarnomalar.',
  },
  {
    id: '25',
    name: 'Narxlarni dinamik boshqarish',
    group: 'Kengaytirish',
    status: 'done',
    path: '/pricing',
    icon: Tags,
    description: 'Sekin sotiladiganlarga chegirma, ulgurji qoidalar va aksiyalar.',
  },
  {
    id: '26',
    name: 'Bron qilish va oldindan buyurtma',
    group: 'Kengaytirish',
    status: 'done',
    path: '/reservations',
    icon: PackageCheck,
    description: 'Zakalat, ombor hold, fulfill→savdo; ochiq market (/m/:slug).',
  },

  // —— AI ——
  {
    id: '27',
    name: 'AI savdo va talabni bashorat qilish',
    group: 'AI',
    status: 'done',
    path: '/ai-forecast',
    icon: Brain,
    description: 'Tarixiy savdo asosida talab bashorati va zaxira yetishmovchiligi.',
  },
  {
    id: '28',
    name: 'AI shaxsiy tavsiyalar va cross-selling',
    group: 'AI',
    status: 'done',
    path: '/ai-recommendations',
    icon: Sparkles,
    description: 'Kassada shaxsiy tavsiya va cross-sell kombinatsiyalari.',
  },
  {
    id: '29',
    name: 'AI dinamik aqlli narx belgilash',
    group: 'AI',
    status: 'done',
    path: '/ai-pricing',
    icon: LineChart,
    description: 'Talab elastikligi va qoldiq tezligiga qarab optimal narx.',
  },
  {
    id: '30',
    name: 'AI mijozlar oqimi va savdo tahlili',
    group: 'AI',
    status: 'done',
    path: '/ai-traffic',
    icon: Store,
    description: 'Oqim, gavjumlik xaritasi (Heatmap) va smena xodimlari tavsiyasi.',
  },
]

export const MODULE_GROUPS: ModuleGroup[] = ['Operatsion', 'Moliya', 'Kengaytirish', 'AI']

export const MODULE_STATUS_LABEL: Record<
  ModuleStatus,
  { label: string; className: string }
> = {
  done: {
    label: 'Tayyor',
    className: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  },
  partial: {
    label: 'Qisman',
    className: 'bg-amber-100 text-amber-900 ring-amber-200',
  },
  pending: {
    label: 'Rejada',
    className: 'bg-slate-100 text-slate-600 ring-slate-200',
  },
}

export function modulesByGroup(): Record<ModuleGroup, PosModule[]> {
  return POS_MODULES.reduce(
    (acc, mod) => {
      acc[mod.group].push(mod)
      return acc
    },
    {
      Operatsion: [],
      Moliya: [],
      Kengaytirish: [],
      AI: [],
    } as Record<ModuleGroup, PosModule[]>,
  )
}

export function moduleStats() {
  const done = POS_MODULES.filter((m) => m.status === 'done').length
  const partial = POS_MODULES.filter((m) => m.status === 'partial').length
  const pending = POS_MODULES.filter((m) => m.status === 'pending').length
  return { total: POS_MODULES.length, done, partial, pending }
}

export function moduleById(id: string): PosModule | undefined {
  return POS_MODULES.find((m) => m.id === id)
}

export const DEFAULT_MODULE_HOTKEYS: Record<string, string> = {
  '01': 'F1',
  '02': 'F2',
  '03': 'F3',
  '04': 'F4',
  '05': 'F5',
  '06': 'F6',
  '07': 'F7',
  '08': 'F8',
  '15': 'F9',
  '20': 'F10',
  '22': 'F11',
  '17': 'F12',
  '10': 'Alt+F',
  '13': 'Alt+K',
  '18': 'Alt+M',
  '23': 'Alt+Y',
  '26': 'Alt+B',
}

export const POPULAR_HOTKEY_OPTIONS = [
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
  'F9',
  'F10',
  'F11',
  'F12',
  'Alt+1',
  'Alt+2',
  'Alt+3',
  'Alt+4',
  'Alt+5',
  'Alt+6',
  'Alt+7',
  'Alt+8',
  'Alt+9',
  'Alt+K',
  'Alt+S',
  'Alt+M',
  'Alt+Y',
  'Alt+B',
  'Alt+F',
]
