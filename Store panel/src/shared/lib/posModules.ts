import type { LucideIcon } from 'lucide-react'
import {
  Archive,
  BarChart3,
  Bot,
  ClipboardList,
  CreditCard,
  Gift,
  Handshake,
  MapPin,
  Package,
  PackageCheck,
  Receipt,
  RefreshCcw,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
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
  { id: '13', name: 'Ish haqi va KPI hisoblash', group: 'Moliya', path: '/payroll', icon: UserStar },
  { id: '14', name: 'Audit va xavfsizlik', group: 'Moliya', path: '/audit', icon: ShieldCheck },
  { id: '15', name: 'Elektron chek va xabarnoma', group: 'Kengaytirish', path: '/receipts', icon: Receipt },
  { id: '17', name: 'Kafolat va qaytarishlar', group: 'Operatsion', path: '/returns', icon: RefreshCcw },
  { id: '18', name: 'Kassir motivatsiyasi va reyting', group: 'Kengaytirish', path: '/motivation', icon: Sparkles },
  { id: '20', name: 'Oflayn rejim va sinxronlash', group: 'Kengaytirish', path: '/offline', icon: WifiOff },
  { id: '22', name: 'Uskunalar integratsiyasi', group: 'Kengaytirish', path: '/devices', icon: Workflow },
  { id: '23', name: 'Yetkazib beruvchilar va kuryerlar', group: 'Kengaytirish', path: '/suppliers', icon: Handshake },
  { id: '24', name: 'Telegram bot va shaxsiy kabinet', group: 'Kengaytirish', path: '/telegram', icon: Bot },
  { id: '26', name: 'Bron qilish va oldindan buyurtma', group: 'Kengaytirish', path: '/reservations', icon: PackageCheck },
]

/** "1" | 1 | "01" → "01" */
export function normalizeModuleId(id: string | number | null | undefined): string {
  if (id === null || id === undefined) return ''
  const raw = String(id).trim()
  if (!raw) return ''
  if (/^\d+$/.test(raw)) return raw.padStart(2, '0')
  return raw
}

export function normalizeModuleIds(ids: Array<string | number> | null | undefined): string[] {
  const out = new Set<string>()
  for (const id of ids || []) {
    const n = normalizeModuleId(id)
    if (n) out.add(n)
  }
  return [...out].sort()
}

export function getGrantedModules(moduleIds: string[]): PosModule[] {
  const set = new Set(normalizeModuleIds(moduleIds))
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
  // F5 — brauzer Refresh; smena uchun Alt+S
  '05': 'Alt+S',
  '06': 'F6',
  '07': 'F7',
  '08': 'F8',
  '15': 'F9',
  '20': 'F10',
  // F11 — brauzer Fullscreen; qurilmalar uchun Alt+U
  '22': 'Alt+U',
  '17': 'F12',
  '10': 'Alt+F',
  '13': 'Alt+K',
  '18': 'Alt+M',
  '23': 'Alt+Y',
  '26': 'Alt+B',
}

/** Brauzer rezerv tugmalari — modul hotkey sifatida ushlanmasin */
export const BROWSER_RESERVED_HOTKEYS = new Set([
  'F5',
  'F11',
  'CTRL+R',
  'CTRL+SHIFT+R',
  'CTRL+W',
  'CTRL+N',
  'CTRL+T',
  'CTRL+L',
])

const HOTKEY_MIGRATIONS: Record<string, Record<string, string>> = {
  '05': { F5: 'Alt+S' },
  '22': { F11: 'Alt+U' },
}

export function getModuleHotkey(
  modId: string,
  customHotkeys?: Record<string, string>,
): string | undefined {
  let raw: string | undefined
  if (customHotkeys && modId in customHotkeys) {
    raw = customHotkeys[modId] || undefined
  } else {
    raw = DEFAULT_MODULE_HOTKEYS[modId]
  }
  if (!raw) return undefined
  const migrated = HOTKEY_MIGRATIONS[modId]?.[cleanHotkey(raw)]
  return migrated || raw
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
