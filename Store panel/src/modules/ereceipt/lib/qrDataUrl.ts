import QRCode from 'qrcode'
import type { ReceiptTicketData } from '@/shared/lib/api'

/** Matndan PNG data URL (brauzerda). Server QR bermasa fallback. */
export async function qrDataUrlFromText(
  text: string,
  opts?: { width?: number; margin?: number },
): Promise<string | null> {
  const value = (text || '').trim()
  if (!value) return null
  try {
    return await QRCode.toDataURL(value, {
      errorCorrectionLevel: 'M',
      margin: opts?.margin ?? 1,
      width: opts?.width ?? 256,
      color: { dark: '#000000', light: '#ffffff' },
    })
  } catch {
    return null
  }
}

/** Backend qr_image_data_url bo‘lmasa market_url dan yasaydi. */
export async function ensureTicketQr(ticket: ReceiptTicketData): Promise<ReceiptTicketData> {
  if (ticket.qr_image_data_url?.trim()) return ticket
  const url = ticket.market_url?.trim()
  if (!url) return ticket
  const dataUrl = await qrDataUrlFromText(url)
  if (!dataUrl) return ticket
  return { ...ticket, qr_image_data_url: dataUrl }
}
