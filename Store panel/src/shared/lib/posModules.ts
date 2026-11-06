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
  Users,
  UserStar,
  Wallet,
  WifiOff,
  Workflow,
} from 'lucide-react'

export type ModuleGroup = 'Operatsion' | 'Moliya' | 'Kengaytirish' | 'AI'

export type PosModule = {
  id: string
  name: string
  group: ModuleGroup
  path: string
  icon: LucideIcon
}

export const POS_MODULES: PosModule[] = [
  { id: '01', name: 'Savdo va Kassa', group: 'Operatsion', path: '/sales', icon: ShoppingCart },
  { id: '02', name: 'Qarz daftari va Nasiya', group: 'Operatsion', path: '/credit', icon: CreditCard },
  { id: '03', name: 'Omborxona', group: 'Operatsion', path: '/inventory', icon: Archive },
  { id: '04', name: 'Mahsulotlar katalogi', group: 'Operatsion', path: '/catalog', icon: Package },
  { id: '05', name: 'Smena boshqaruvi', group: 'Operatsion', path: '/shifts', icon: ClipboardList },
  { id: '06', name: 'Xodimlarga rollar biriktirish', group: 'Operatsion', path: '/employees', icon: Users },
  { id: '07', name: 'Hisobotlar va tahlil', group: 'Moliya', path: '/reports', icon: BarChart3 },
  { id: '08', name: 'Mijozlar va sodiqlik dasturi', group: 'Moliya', path: '/customers', icon: Gift },
  { id: '10', name: 'Moliya va xarajatlar boshqaruvi', group: 'Moliya', path: '/finance', icon: Wallet },
  { id: '11', name: 'Multi-filial va markaziy boshqaruv', group: 'Moliya', path: '/branches', icon: MapPin },
  { id: '12', name: 'E-commerce va onlayn integratsiya', group: 'Moliya', path: '/market', icon: ShoppingBag },
  { id: '13', name: 'Ish haqi va KPI hisoblash', group: 'Moliya', path: '/payroll', icon: UserStar },
  { id: '14', name: 'Audit va xavfsizlik', group: 'Moliya', path: '/audit', icon: ShieldCheck },
  { id: '15', name: 'Elektron chek va xabarnoma', group: 'Kengaytirish', path: '/receipts', icon: Receipt },
  { id: '16', name: 'Muddatli to‘lov va bo‘lib to‘lash', group: 'Kengaytirish', path: '/installments', icon: BadgePercent },
  { id: '17', name: 'Kafolat va qaytarishlar', group: 'Operatsion', path: '/returns', icon: RefreshCcw },
  { id: '18', name: 'Kassir motivatsiyasi va reyting', group: 'Kengaytirish', path: '/motivation', icon: Sparkles },
  { id: '19', name: 'Shtrix-kod generator va etiketka', group: 'Kengaytirish', path: '/barcodes', icon: ScanBarcode },
  { id: '20', name: 'Oflayn rejim va sinxronlash', group: 'Kengaytirish', path: '/offline', icon: WifiOff },
  { id: '21', name: 'Mobil kassa va inkassatsiya', group: 'Kengaytirish', path: '/mobile-pos', icon: MonitorSmartphone },
  { id: '22', name: 'Uskunalar integratsiyasi', group: 'Kengaytirish', path: '/devices', icon: Workflow },
  { id: '23', name: 'Yetkazib beruvchilar va kuryerlar', group: 'Kengaytirish', path: '/suppliers', icon: Handshake },
  { id: '24', name: 'Telegram bot va shaxsiy kabinet', group: 'Kengaytirish', path: '/telegram', icon: Bot },
  { id: '25', name: 'Narxlarni dinamik boshqarish', group: 'Kengaytirish', path: '/pricing', icon: Tags },
  { id: '26', name: 'Bron qilish va oldindan buyurtma', group: 'Kengaytirish', path: '/reservations', icon: PackageCheck },
  { id: '27', name: 'AI savdo va talab bashorati', group: 'AI', path: '/ai-forecast', icon: Brain },
  { id: '28', name: 'AI shaxsiy tavsiyalar', group: 'AI', path: '/ai-recommendations', icon: Sparkles },
  { id: '29', name: 'AI dinamik aqlli narx', group: 'AI', path: '/ai-pricing', icon: LineChart },
  { id: '30', name: 'AI mijozlar oqimi tahlili', group: 'AI', path: '/ai-traffic', icon: Store },
]

export function getGrantedModules(moduleIds: string[]): PosModule[] {
  const set = new Set(moduleIds)
  return POS_MODULES.filter((m) => set.has(m.id))
}

export function groupModules(modules: PosModule[]): Record<ModuleGroup, PosModule[]> {
  return modules.reduce(
    (acc, mod) => {
      acc[mod.group] = [...(acc[mod.group] ?? []), mod]
      return acc
    },
    {} as Record<ModuleGroup, PosModule[]>,
  )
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

export function getModuleHotkey(
  modId: string,
  customHotkeys?: Record<string, string>,
): string | undefined {
  if (customHotkeys && modId in customHotkeys) {
    return customHotkeys[modId] || undefined
  }
  return DEFAULT_MODULE_HOTKEYS[modId]
}

export function cleanHotkey(raw?: string | null): string {
  if (!raw) return ''
  return raw.replace(/\s+/g, '').toUpperCase()
}

export function isHotkeyMatch(targetHotkey: string | undefined | null, e: KeyboardEvent): boolean {
  const target = cleanHotkey(targetHotkey)
  if (!target) return false

  // Modifiers check
  const needCtrl = target.includes('CTRL')
  const needAlt = target.includes('ALT')
  const needShift = target.includes('SHIFT')

  if (Boolean(e.ctrlKey) !== needCtrl) return false
  if (Boolean(e.altKey) !== needAlt) return false
  if (needShift && !e.shiftKey) return false

  // Extract base key from target (e.g. from "ALT+1" -> "1", "ALT+S" -> "S", "F1" -> "F1")
  const targetBase = target.split('+').pop()!

  // Check physical code (layout-independent for letters and numbers)
  let codeBase = ''
  if (/^Key[A-Z]$/i.test(e.code)) {
    codeBase = e.code.slice(3).toUpperCase()
  } else if (/^Digit\d$/i.test(e.code)) {
    codeBase = e.code.slice(5)
  } else if (/^Numpad\d$/i.test(e.code)) {
    codeBase = e.code.slice(6)
  } else if (/^F\d{1,2}$/i.test(e.code)) {
    codeBase = e.code.toUpperCase()
  }

  // Check typed character key (e.key)
  let charBase = ''
  if (/^F\d{1,2}$/i.test(e.key)) {
    charBase = e.key.toUpperCase()
  } else if (e.key && e.key.length === 1) {
    charBase = e.key.toUpperCase()
  }

  return targetBase === codeBase || targetBase === charBase
}

export function normalizeHotkeyEvent(e: KeyboardEvent): string | null {
  if (e.key === 'Control' || e.key === 'Alt' || e.key === 'Shift' || e.key === 'Meta') return null

  const parts: string[] = []
  if (e.ctrlKey) parts.push('Ctrl')
  if (e.altKey) parts.push('Alt')
  if (e.shiftKey && !e.key.startsWith('F')) parts.push('Shift')

  // Layout-independent letter or digit derivation
  let base = ''
  if (/^Key[A-Z]$/i.test(e.code)) {
    base = e.code.slice(3).toUpperCase()
  } else if (/^Digit\d$/i.test(e.code)) {
    base = e.code.slice(5)
  } else if (/^Numpad\d$/i.test(e.code)) {
    base = e.code.slice(6)
  } else if (/^F\d{1,2}$/i.test(e.code) || /^F\d{1,2}$/i.test(e.key)) {
    base = (e.key || e.code).toUpperCase()
  } else if (e.key && e.key.length === 1) {
    base = e.key.toUpperCase()
  }

  if (!base) return null

  // If no modifier and not F-key and not single alphanumeric, ignore
  if (!parts.length && !/^F\d{1,2}$/.test(base) && !/^[A-Z0-9]$/.test(base)) {
    return null
  }

  parts.push(base)
  return parts.join('+')
}
