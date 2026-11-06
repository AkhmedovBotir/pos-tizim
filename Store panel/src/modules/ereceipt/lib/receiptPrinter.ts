import { API_BASE, api, type ReceiptPreview } from '@/shared/lib/api'
import { buildQoshidaPrintHtml, paperMmFromPreview } from './qoshidaReceiptHtml'

export type PrintReceiptResult = {
  ok: boolean
  mode: 'backend' | 'electron' | 'iframe' | 'window'
  detail?: string
}

function canUseBackendPrinter(): boolean {
  try {
    const host = new URL(API_BASE, window.location.origin).hostname
    const local = host === 'localhost' || host === '127.0.0.1' || host === '::1'
    return local || Boolean(window.electronAPI?.printSilent)
  } catch {
    return Boolean(window.electronAPI?.printSilent)
  }
}

async function tryBackendDirect(
  preview: ReceiptPreview,
  deviceName?: string,
): Promise<PrintReceiptResult | null> {
  if (!canUseBackendPrinter()) return null
  try {
    const res = await api.printReceiptDirect({
      paper_width_mm: paperMmFromPreview(preview),
      printer_name: deviceName || null,
      lines: preview.lines,
      plain_text: preview.plain_text,
      ticket: preview.ticket ?? null,
    })
    if (res.ok) {
      return {
        ok: true,
        mode: 'backend',
        detail: res.printer ? `Printer: ${res.printer}` : res.detail || 'GDI',
      }
    }
    console.warn('print-direct:', res.detail)
  } catch (err) {
    console.warn('print-direct:', err)
  }
  return null
}

function applyDynamicPageHeight(doc: Document, paperMm: number) {
  try {
    const scrollH = doc.body ? doc.body.scrollHeight : 0
    if (scrollH > 0) {
      const heightMm = Math.ceil(scrollH * 0.264583) + 5
      const styleEl = doc.createElement('style')
      styleEl.textContent = `@page { size: ${paperMm}mm ${heightMm}mm !important; margin: 0 !important; }`
      doc.head.appendChild(styleEl)
    }
  } catch {
    /* ignore */
  }
}

function printViaIframe(html: string, paperMm: number): Promise<boolean> {
  return new Promise((resolve) => {
    const frameId = 'pos-thermal-print-frame'
    document.getElementById(frameId)?.remove()

    const iframe = document.createElement('iframe')
    iframe.id = frameId
    iframe.setAttribute('aria-hidden', 'true')
    iframe.style.cssText =
      'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none'
    document.body.appendChild(iframe)

    const doc = iframe.contentDocument
    const win = iframe.contentWindow
    if (!doc || !win) {
      iframe.remove()
      resolve(false)
      return
    }

    doc.open()
    doc.write(html)
    doc.close()

    const imgs = Array.from(doc.images || [])
    const go = () => {
      applyDynamicPageHeight(doc, paperMm)
      try {
        win.focus()
        win.print()
        resolve(true)
      } catch {
        resolve(false)
      } finally {
        window.setTimeout(() => iframe.remove(), 500)
      }
    }

    if (!imgs.length) {
      window.setTimeout(go, 50)
      return
    }
    let left = imgs.length
    const tick = () => {
      left -= 1
      if (left <= 0) window.setTimeout(go, 40)
    }
    imgs.forEach((img) => {
      if (img.complete) tick()
      else {
        img.addEventListener('load', tick)
        img.addEventListener('error', tick)
      }
    })
    window.setTimeout(go, 2000)
  })
}

function buildHtml(preview: ReceiptPreview): string {
  const mm = paperMmFromPreview(preview)
  if (preview.ticket) {
    return buildQoshidaPrintHtml(preview.ticket, mm)
  }
  // Zaxira: oddiy matn
  const body = (preview.plain_text || '')
    .split('\n')
    .map((l) => `<div style="white-space:pre">${l.replace(/</g, '&lt;')}</div>`)
    .join('')
  return `<!doctype html><html><head><meta charset="utf-8"/><style>
@page{size:${mm}mm auto;margin:0}body{font-family:Arial,sans-serif;font-size:12px;width:${mm}mm;margin:0 auto;padding:3mm}
</style></head><body>${body}</body></html>`
}

/**
 * Qoshida oqimi: backend GDI → Electron → iframe print
 */
export async function printReceipt(
  preview: ReceiptPreview,
  opts?: { deviceName?: string; skipBackend?: boolean },
): Promise<PrintReceiptResult> {
  if (!opts?.skipBackend) {
    const backend = await tryBackendDirect(preview, opts?.deviceName)
    if (backend) return backend
  }

  const html = buildHtml(preview)
  const mm = paperMmFromPreview(preview)

  const electronPrint = window.electronAPI?.printSilent
  if (electronPrint) {
    try {
      const res = await electronPrint({
        html,
        deviceName: opts?.deviceName,
        paperWidthMm: mm,
      })
      if (res.ok) return { ok: true, mode: 'electron', detail: 'Qoshida HTML' }
      console.warn('Electron print:', res.error)
    } catch (err) {
      console.warn('Electron print:', err)
    }
  }

  const ok = await printViaIframe(html, mm)
  if (ok) {
    return {
      ok: true,
      mode: 'iframe',
      detail: 'Chop oynasi: Vertikal, masshtab 100%',
    }
  }

  return { ok: false, mode: 'iframe', detail: 'Chop oynasi ochilmadi' }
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

export const buildThermalPrintDocument = buildHtml
export const buildReceiptPrintHtml = buildHtml
