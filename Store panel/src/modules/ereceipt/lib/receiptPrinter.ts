import { api, type ReceiptPreview } from '@/shared/lib/api'
import { buildQoshidaPrintHtml, paperMmFromPreview } from './qoshidaReceiptHtml'
import { ensureTicketQr } from './qrDataUrl'
import {
  isWebUsbBlockedByWindowsDriver,
  isWebUsbSupported,
  listPairedWebUsbPrinters,
  loadSavedWebUsbPrinter,
  printViaWebUsb,
} from './webUsbPrinter'

export type PrintReceiptResult = {
  ok: boolean
  mode: 'electron' | 'agent' | 'backend' | 'webusb' | 'none'
  detail?: string
}

export type AgentPrinterInfo = {
  name: string
  displayName?: string
  description?: string
  isDefault?: boolean
}

/** Windows sozlamasidagi asosiy termal printer. */
export const DEFAULT_WINDOWS_PRINTER = 'Xprinter XP-365B'

export {
  isWebUsbSupported,
  requestWebUsbPrinter,
  loadSavedWebUsbPrinter,
  listPairedWebUsbPrinters,
  openWindowsPrinterSettings,
  DRIVER_LOCK_HINT,
  clearWebUsbDriverLock,
  isWebUsbBlockedByWindowsDriver,
} from './webUsbPrinter'

export const LOCAL_PRINT_AGENT_BASE =
  (typeof import.meta !== 'undefined' &&
    (import.meta as ImportMeta & { env?: { VITE_PRINT_AGENT_URL?: string } }).env
      ?.VITE_PRINT_AGENT_URL) ||
  'http://127.0.0.1:17325'

const AGENT_BASES = [
  LOCAL_PRINT_AGENT_BASE.replace(/\/$/, ''),
  'http://127.0.0.1:17325',
  'http://localhost:17325',
].filter((v, i, a) => a.indexOf(v) === i)

let printLock: Promise<PrintReceiptResult> | null = null

/** WebUSB nomi (Printer-80) → Windows spooler nomi. */
export function normalizeWindowsPrinterName(name?: string | null): string {
  const n = (name || '').trim()
  if (!n) return DEFAULT_WINDOWS_PRINTER
  if (/^printer-?80$/i.test(n)) return DEFAULT_WINDOWS_PRINTER
  if (/^usb\s*printer$/i.test(n)) return DEFAULT_WINDOWS_PRINTER
  if (/xprinter/i.test(n) && !/xp-365b/i.test(n)) return DEFAULT_WINDOWS_PRINTER
  return n
}

async function pingBase(base: string, ms = 1200): Promise<boolean> {
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), ms)
  try {
    const res = await fetch(`${base}/health`, {
      signal: ctrl.signal,
      mode: 'cors',
      cache: 'no-store',
    })
    return res.ok
  } catch {
    return false
  } finally {
    window.clearTimeout(timer)
  }
}

async function discoverAgentBase(): Promise<string | null> {
  for (const base of AGENT_BASES) {
    if (await pingBase(base)) return base
  }
  return null
}

function sleep(ms: number) {
  return new Promise<void>((r) => window.setTimeout(r, ms))
}

async function resolvePrinterName(explicit?: string): Promise<string> {
  const name = (explicit || '').trim()
  if (name) return normalizeWindowsPrinterName(name)
  try {
    const s = await api.getDeviceSettings()
    const fromSettings = (s.printer_name || '').trim()
    if (fromSettings) return normalizeWindowsPrinterName(fromSettings)
  } catch {
    /* ignore */
  }
  return DEFAULT_WINDOWS_PRINTER
}

async function enrichPreview(preview: ReceiptPreview): Promise<ReceiptPreview> {
  if (!preview.ticket) return preview
  const ticket = await ensureTicketQr(preview.ticket)
  if (ticket === preview.ticket) return preview
  return { ...preview, ticket }
}

function buildHtml(preview: ReceiptPreview): string {
  const mm = paperMmFromPreview(preview)
  if (preview.ticket) {
    return buildQoshidaPrintHtml(preview.ticket, mm)
  }
  const body = (preview.plain_text || '')
    .split('\n')
    .map((l) => `<div style="white-space:pre">${l.replace(/</g, '&lt;')}</div>`)
    .join('')
  return `<!doctype html><html><head><meta charset="utf-8"/><style>
@page{size:${mm}mm auto;margin:0}
html,body{margin:0;padding:0;width:${mm}mm}
body{font-family:Arial,sans-serif;font-size:12px;padding:2mm;box-sizing:border-box}
</style></head><body>${body}</body></html>`
}

/** O‘rnatishsiz yoqish: Electron / protokol / mavjud lokal xizmat. */
export async function startPrintService(): Promise<{
  ok: boolean
  detail: string
  defaultPrinter?: string
}> {
  // 1) Electron ichida — darhol
  if (window.electronAPI?.ensurePrintService) {
    try {
      const res = await window.electronAPI.ensurePrintService()
      if (res.ok) {
        await sleep(400)
        const health = await pingLocalPrintAgent()
        if (health.ok) {
          return {
            ok: true,
            detail: 'Chop yoqildi',
            defaultPrinter: health.defaultPrinter || DEFAULT_WINDOWS_PRINTER,
          }
        }
        return { ok: true, detail: 'Chop yoqildi', defaultPrinter: DEFAULT_WINDOWS_PRINTER }
      }
    } catch {
      /* continue */
    }
  }

  // 2) Allaqachon ishlayaptimi?
  let base = await discoverAgentBase()
  if (base) {
    const health = await pingLocalPrintAgent()
    return {
      ok: true,
      detail: 'Chop allaqachon yoqilgan',
      defaultPrinter: health.defaultPrinter || DEFAULT_WINDOWS_PRINTER,
    }
  }

  // 3) POS Store protokoli (agar bir marta ochilgan bo‘lsa — o‘rnatish so‘ralmaydi)
  try {
    const iframe = document.createElement('iframe')
    iframe.style.display = 'none'
    iframe.src = 'pos-store://ensure-print'
    document.body.appendChild(iframe)
    window.setTimeout(() => iframe.remove(), 2000)
  } catch {
    try {
      window.location.href = 'pos-store://ensure-print'
    } catch {
      /* ignore */
    }
  }

  for (let i = 0; i < 8; i++) {
    await sleep(500)
    base = await discoverAgentBase()
    if (base) {
      const health = await pingLocalPrintAgent()
      return {
        ok: true,
        detail: 'Chop yoqildi',
        defaultPrinter: health.defaultPrinter || DEFAULT_WINDOWS_PRINTER,
      }
    }
  }

  return {
    ok: false,
    detail: 'Hali o‘chiq. «Yoqish» ni qayta bosing yoki Sinov chekini sinab ko‘ring.',
  }
}

export async function pingLocalPrintAgent(): Promise<{
  ok: boolean
  detail?: string
  defaultPrinter?: string
}> {
  const base = await discoverAgentBase()
  if (base) {
    try {
      const res = await fetch(`${base}/health`, { mode: 'cors', cache: 'no-store' })
      const data = (await res.json()) as { ok?: boolean; default_printer?: string }
      return {
        ok: true,
        detail: 'Windows chop',
        defaultPrinter: data.default_printer || DEFAULT_WINDOWS_PRINTER,
      }
    } catch {
      return { ok: true, detail: 'Windows chop', defaultPrinter: DEFAULT_WINDOWS_PRINTER }
    }
  }
  return { ok: false, detail: 'Chop o‘chiq' }
}

export async function listAgentPrinters(): Promise<{
  ok: boolean
  printers: AgentPrinterInfo[]
  detail?: string
}> {
  const names = new Map<string, AgentPrinterInfo>()
  const base = await discoverAgentBase()
  if (base) {
    try {
      const res = await fetch(`${base}/printers`, { mode: 'cors', cache: 'no-store' })
      const data = (await res.json()) as { ok?: boolean; printers?: AgentPrinterInfo[] }
      if (data.ok && data.printers) {
        for (const p of data.printers) {
          names.set(p.name, {
            name: p.name,
            displayName: p.displayName || p.name,
            description: p.description || 'Windows',
            isDefault: Boolean(p.isDefault),
          })
        }
      }
    } catch {
      /* ignore */
    }
  }

  if (!names.size && isWebUsbSupported() && !isWebUsbBlockedByWindowsDriver()) {
    const paired = await listPairedWebUsbPrinters()
    const saved = loadSavedWebUsbPrinter()
    for (const p of paired) {
      names.set(p.productName, {
        name: p.productName,
        displayName: p.productName,
        description: 'WebUSB',
        isDefault: false,
      })
    }
    if (saved) {
      names.set(saved.productName, {
        name: saved.productName,
        displayName: saved.productName,
        description: 'WebUSB',
        isDefault: true,
      })
    }
  }

  if (!names.has(DEFAULT_WINDOWS_PRINTER)) {
    names.set(DEFAULT_WINDOWS_PRINTER, {
      name: DEFAULT_WINDOWS_PRINTER,
      displayName: DEFAULT_WINDOWS_PRINTER,
      description: 'Windows',
      isDefault: true,
    })
  }

  const list = [...names.values()]
  list.sort((a, b) => {
    const ax = /xprinter/i.test(a.name) ? 0 : 1
    const bx = /xprinter/i.test(b.name) ? 0 : 1
    return ax - bx || a.name.localeCompare(b.name)
  })
  return {
    ok: list.length > 0,
    printers: list,
    detail: base ? 'Windows' : 'Xprinter',
  }
}

async function tryElectronSilent(
  html: string,
  deviceName: string,
  paperMm: number,
): Promise<PrintReceiptResult | null> {
  const electronPrint = window.electronAPI?.printSilent
  if (!electronPrint) return null
  try {
    const res = await electronPrint({ html, deviceName, paperWidthMm: paperMm })
    if (res.ok) return { ok: true, mode: 'electron', detail: `Printer: ${deviceName}` }
    return null
  } catch {
    return null
  }
}

async function tryLocalPrintAgent(
  preview: ReceiptPreview,
  deviceName: string,
): Promise<PrintReceiptResult | null> {
  const base = await discoverAgentBase()
  if (!base) return null
  const mm = paperMmFromPreview(preview)
  const candidates = [deviceName, DEFAULT_WINDOWS_PRINTER].filter(
    (v, i, a) => v && a.indexOf(v) === i,
  )

  for (const printer of candidates) {
    try {
      const res = await fetch(`${base}/print`, {
        method: 'POST',
        mode: 'cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paper_width_mm: mm,
          printer_name: printer,
          ticket: preview.ticket ?? null,
          lines: preview.lines || [],
          plain_text: preview.plain_text || null,
        }),
      })
      const data = (await res.json()) as { ok?: boolean; printer?: string; detail?: string }
      if (data.ok) {
        return {
          ok: true,
          mode: 'agent',
          detail: `Windows · ${data.printer || printer}`,
        }
      }
    } catch {
      /* next */
    }
  }
  return null
}

async function tryBackendPrintDirect(
  preview: ReceiptPreview,
  deviceName: string,
  saleId?: number | null,
): Promise<PrintReceiptResult | null> {
  try {
    const mm = paperMmFromPreview(preview)
    const res = await api.printReceiptDirect({
      paper_width_mm: mm,
      printer_name: deviceName,
      ticket: preview.ticket ?? null,
      lines: preview.lines || [],
      plain_text: preview.plain_text || null,
      sale_id: saleId ?? null,
    })
    if (res.ok) {
      return {
        ok: true,
        mode: 'backend',
        detail: `Windows · ${res.printer || deviceName}`,
      }
    }
    return null
  } catch {
    return null
  }
}

async function printReceiptUnlocked(
  preview: ReceiptPreview,
  opts?: { deviceName?: string; saleId?: number | null },
): Promise<PrintReceiptResult> {
  const enriched = await enrichPreview(preview)
  const deviceName = await resolvePrinterName(opts?.deviceName)
  const html = buildHtml(enriched)
  const mm = paperMmFromPreview(enriched)

  // Xizmat o‘chiq bo‘lsa — o‘rnatishsiz uyg‘otish
  if (!(await discoverAgentBase()) && !window.electronAPI?.printSilent) {
    await startPrintService().catch(() => null)
  }

  const agent = await tryLocalPrintAgent(enriched, deviceName)
  if (agent?.ok) return agent

  const electron = await tryElectronSilent(html, deviceName, mm)
  if (electron?.ok) return electron

  const backend = await tryBackendPrintDirect(enriched, deviceName, opts?.saleId)
  if (backend?.ok) return backend

  if (isWebUsbSupported() && !isWebUsbBlockedByWindowsDriver()) {
    const saved = loadSavedWebUsbPrinter()
    const paired = await listPairedWebUsbPrinters()
    if (saved || paired.length) {
      const res = await printViaWebUsb(enriched)
      if (res.ok) return { ok: true, mode: 'webusb', detail: res.detail }
    }
  }

  return {
    ok: false,
    mode: 'none',
    detail: 'Chop o‘chiq. Yuqoridagi «Yoqish» ni bosing, keyin Sinov cheki.',
  }
}

export async function printReceipt(
  preview: ReceiptPreview,
  opts?: {
    deviceName?: string
    saleId?: number | null
    allowDialog?: boolean
    skipBackend?: boolean
  },
): Promise<PrintReceiptResult> {
  if (printLock) return printLock
  printLock = printReceiptUnlocked(preview, {
    deviceName: opts?.deviceName,
    saleId: opts?.saleId,
  }).finally(() => {
    printLock = null
  })
  return printLock
}

export async function printSaleDirect(
  saleId: number,
  opts?: { printerName?: string; allowDialog?: boolean },
): Promise<PrintReceiptResult> {
  const deviceName = await resolvePrinterName(opts?.printerName)
  try {
    const preview = await api.renderSaleReceipt(saleId)
    return printReceipt(preview, { deviceName, saleId })
  } catch (err) {
    return {
      ok: false,
      mode: 'none',
      detail: err instanceof Error ? err.message : 'Chek yuklanmadi',
    }
  }
}

export async function printReceiptPreview(
  preview: ReceiptPreview,
  opts?: { printerName?: string },
): Promise<PrintReceiptResult> {
  return printReceipt(preview, { deviceName: opts?.printerName })
}

export function openReceiptPrintWindow(preview: ReceiptPreview): boolean {
  void printReceipt(preview)
  return true
}

export function isElectronPrintAvailable(): boolean {
  return Boolean(window.electronAPI?.printSilent)
}

export function wakePrintService(): void {
  void startPrintService()
}

export async function ensureLocalPrintService(): Promise<boolean> {
  const res = await startPrintService()
  return res.ok
}

export const buildThermalPrintDocument = buildHtml
export const buildReceiptPrintHtml = buildHtml
