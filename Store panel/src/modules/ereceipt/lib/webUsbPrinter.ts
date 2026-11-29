/**
 * Brauzer WebUSB — faqat web, desktop/agent yo‘q.
 * Windows printer driver USB ni band qilsa Access denied → foydalanuvchi
 * Windows dan Printer-80 ni o‘chiradi, keyin raw USB orqali oynasiz chop.
 */
import type { ReceiptPreview, ReceiptTicketData } from '@/shared/lib/api'
import { paperMmFromPreview } from './qoshidaReceiptHtml'

const STORAGE_KEY = 'pos_webusb_printer'
const LOCK_KEY = 'pos_webusb_driver_lock'

export type WebUsbPrinterInfo = {
  vendorId: number
  productId: number
  productName: string
  serialNumber?: string
}

export const DRIVER_LOCK_HINT =
  'Windows «Xprinter XP-365B» driver USB ni band qilgan. Printerni o‘chirmang — chop Windows orqali (print-agent) ishlaydi.'

export function isWebUsbSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.usb)
}

export function loadSavedWebUsbPrinter(): WebUsbPrinterInfo | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as WebUsbPrinterInfo
    if (!p?.vendorId || !p?.productId) return null
    return p
  } catch {
    return null
  }
}

export function saveWebUsbPrinter(info: WebUsbPrinterInfo): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(info))
}

export function clearWebUsbPrinter(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export function isWebUsbBlockedByWindowsDriver(): boolean {
  try {
    return localStorage.getItem(LOCK_KEY) === '1'
  } catch {
    return false
  }
}

export function clearWebUsbDriverLock(): void {
  try {
    localStorage.removeItem(LOCK_KEY)
  } catch {
    /* ignore */
  }
}

function markDriverLock() {
  try {
    localStorage.setItem(LOCK_KEY, '1')
  } catch {
    /* ignore */
  }
}

function clearDriverLock() {
  clearWebUsbDriverLock()
}

function deviceToInfo(device: USBDevice): WebUsbPrinterInfo {
  return {
    vendorId: device.vendorId,
    productId: device.productId,
    productName:
      device.productName ||
      `USB ${device.vendorId.toString(16)}:${device.productId.toString(16)}`,
    serialNumber: device.serialNumber || undefined,
  }
}

export function isUsbAccessDenied(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '')
  return /access denied|securityerror|notallowederror|claiminterface|device busy|busy|WINDOWS_DRIVER_LOCK/i.test(
    msg,
  )
}

/** Foydalanuvchi tanlovi + darhol open sinovi. */
export async function requestWebUsbPrinter(): Promise<WebUsbPrinterInfo> {
  if (!isWebUsbSupported()) {
    throw new Error('Chrome yoki Edge kerak (WebUSB)')
  }
  const usb = navigator.usb
  if (!usb) throw new Error('WebUSB yo‘q')

  const device = await usb.requestDevice({
    filters: [
      { classCode: 7 },
      { vendorId: 0x0483 },
      { vendorId: 0x28e9 },
      { vendorId: 0x1a86 },
      { vendorId: 0x0416 },
      { vendorId: 0x0fe6 },
      { vendorId: 0x0519 },
      { vendorId: 0x6868 },
      { vendorId: 0x4b43 },
      { vendorId: 0x0dd4 },
      { vendorId: 0x1504 },
    ],
  })

  // Darhol ochib ko‘ramiz — Access denied ni erta aniqlash
  try {
    await device.open()
    await device.close()
    clearDriverLock()
  } catch (err) {
    if (isUsbAccessDenied(err)) {
      markDriverLock()
      const info = deviceToInfo(device)
      saveWebUsbPrinter(info)
      throw new Error(DRIVER_LOCK_HINT)
    }
    throw err
  }

  const info = deviceToInfo(device)
  saveWebUsbPrinter(info)
  return info
}

export async function listPairedWebUsbPrinters(): Promise<WebUsbPrinterInfo[]> {
  const usb = navigator.usb
  if (!usb) return []
  try {
    const devices = await usb.getDevices()
    return devices.map(deviceToInfo)
  } catch {
    return []
  }
}

function ticketToLines(ticket: ReceiptTicketData, paperMm: number): string[] {
  const width = paperMm <= 58 ? 32 : 42
  const line = (ch = '-') => ch.repeat(width)
  const center = (s: string) => {
    const t = s.slice(0, width)
    const pad = Math.max(0, Math.floor((width - t.length) / 2))
    return ' '.repeat(pad) + t
  }
  const rows: string[] = []
  rows.push(center(ticket.check_label || 'CHEK'))
  if (ticket.datetime) rows.push(center(ticket.datetime))
  if (ticket.shop_name) rows.push(center(ticket.shop_name))
  if (ticket.seller_name) rows.push(`Kassir: ${ticket.seller_name}`)
  if (ticket.customer_line) rows.push(ticket.customer_line)
  for (const h of ticket.header_extra || []) {
    if (h) rows.push(h)
  }
  rows.push(line())
  if (ticket.show_items !== false) {
    for (const it of ticket.items || []) {
      const name = (it.name || '').slice(0, width)
      rows.push(name)
      const qty = `${it.qty || ''} x ${it.price || ''}`
      const total = it.total || ''
      const gap = Math.max(1, width - qty.length - total.length)
      rows.push(qty + ' '.repeat(gap) + total)
    }
    rows.push(line())
  }
  if (ticket.show_totals !== false) {
    rows.push(center(`JAMI: ${ticket.total || ''}`))
    if (ticket.payment_label) rows.push(ticket.payment_label)
    if (ticket.cash_amount) rows.push(`Naqd: ${ticket.cash_amount}`)
    if (ticket.card_amount) rows.push(`Karta: ${ticket.card_amount}`)
    if (ticket.change_amount) rows.push(`Qaytim: ${ticket.change_amount}`)
    if (ticket.discount) rows.push(`Chegirma: ${ticket.discount}`)
  }
  if (ticket.status_text) rows.push(center(ticket.status_text))
  rows.push(line())
  for (const f of ticket.footer_lines || []) {
    if (f) rows.push(center(f))
  }
  if (ticket.market_url) {
    rows.push('')
    rows.push(center('Online:'))
    rows.push(ticket.market_url.slice(0, width))
  }
  rows.push('')
  rows.push('')
  return rows
}

function previewToLines(preview: ReceiptPreview): string[] {
  const mm = paperMmFromPreview(preview)
  if (preview.ticket) return ticketToLines(preview.ticket, mm)
  return String(preview.plain_text || 'CHEK')
    .split(/\r?\n/)
    .filter((l) => l.length > 0)
}

function buildEscPos(lines: string[]): Uint8Array {
  const enc = new TextEncoder()
  const chunks: Uint8Array[] = []
  const push = (...bytes: number[]) => chunks.push(new Uint8Array(bytes))

  push(0x1b, 0x40) // init
  push(0x1c, 0x26) // UTF-8 (ko‘p Xprinter)

  for (const line of lines) {
    chunks.push(enc.encode(line))
    push(0x0a)
  }
  push(0x0a, 0x0a)
  push(0x1d, 0x56, 0x00) // cut

  let len = 0
  for (const c of chunks) len += c.length
  const out = new Uint8Array(len)
  let o = 0
  for (const c of chunks) {
    out.set(c, o)
    o += c.length
  }
  return out
}

async function findDevice(saved: WebUsbPrinterInfo | null): Promise<USBDevice | null> {
  const usb = navigator.usb
  if (!usb) return null
  const devices = await usb.getDevices()
  if (!devices.length) return null
  if (saved) {
    const match = devices.find(
      (d: USBDevice) =>
        d.vendorId === saved.vendorId &&
        d.productId === saved.productId &&
        (!saved.serialNumber || d.serialNumber === saved.serialNumber),
    )
    if (match) return match
  }
  return devices[0] || null
}

async function claimAndWrite(device: USBDevice, data: Uint8Array): Promise<void> {
  try {
    await device.open()
  } catch (err) {
    if (isUsbAccessDenied(err)) throw new Error('WINDOWS_DRIVER_LOCK')
    throw err
  }

  if (device.configuration === null) {
    await device.selectConfiguration(1)
  }

  const conf = device.configuration
  if (!conf) throw new Error('USB konfiguratsiya yo‘q')

  let claimed = false
  let outEndpoint: USBEndpoint | null = null
  let ifaceNum = 0

  for (const iface of conf.interfaces) {
    for (const alt of iface.alternates) {
      const ep = alt.endpoints.find((e: USBEndpoint) => e.direction === 'out')
      if (!ep) continue
      try {
        if (!iface.claimed) {
          await device.claimInterface(iface.interfaceNumber)
        }
        try {
          await device.selectAlternateInterface(iface.interfaceNumber, alt.alternateSetting)
        } catch {
          /* ignore */
        }
        outEndpoint = ep
        ifaceNum = iface.interfaceNumber
        claimed = true
        break
      } catch {
        /* next iface */
      }
    }
    if (claimed) break
  }

  if (!claimed || !outEndpoint) {
    try {
      await device.close()
    } catch {
      /* ignore */
    }
    throw new Error('WINDOWS_DRIVER_LOCK')
  }

  try {
    const PACKET = outEndpoint.packetSize || 64
    for (let i = 0; i < data.length; i += PACKET) {
      const slice = data.subarray(i, Math.min(i + PACKET, data.length))
      await device.transferOut(outEndpoint.endpointNumber, new Uint8Array(slice))
    }
  } finally {
    try {
      await device.releaseInterface(ifaceNum)
    } catch {
      /* ignore */
    }
    try {
      await device.close()
    } catch {
      /* ignore */
    }
  }
}

export async function printViaWebUsb(
  preview: ReceiptPreview,
): Promise<{ ok: boolean; detail?: string; printer?: string }> {
  if (!isWebUsbSupported()) {
    return { ok: false, detail: 'Chrome yoki Edge da oching (WebUSB)' }
  }

  const saved = loadSavedWebUsbPrinter()
  const device = await findDevice(saved)

  if (!device) {
    return {
      ok: false,
      detail: 'USB printer ulanmagan. Uskunalar → «USB printer ulash»',
    }
  }

  const lines = previewToLines(preview)
  const payload = buildEscPos(lines)
  const name = device.productName || saved?.productName || 'USB printer'

  try {
    await claimAndWrite(device, payload)
    saveWebUsbPrinter(deviceToInfo(device))
    clearDriverLock()
    return { ok: true, detail: `WebUSB · ${name}`, printer: name }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (msg === 'WINDOWS_DRIVER_LOCK' || isUsbAccessDenied(err)) {
      markDriverLock()
      return { ok: false, detail: 'WINDOWS_DRIVER_LOCK', printer: name }
    }
    return { ok: false, detail: msg || 'WebUSB chop xatosi' }
  }
}

/** Windows printer sozlamalarini ochish (desktop app emas). */
export function openWindowsPrinterSettings(): void {
  try {
    window.open('ms-settings:printers', '_blank')
  } catch {
    /* ignore */
  }
}
