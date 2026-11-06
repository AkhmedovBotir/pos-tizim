import { ereceiptImageSrc, type ReceiptPreview, type ReceiptPreviewLine } from '@/shared/lib/api'

/** 203 DPI termal: 58mm ≈ 448 dot, 80mm ≈ 640 — chap/o‘ng xavfsiz zaxira */
export function rasterWidthPx(paperMm: number): number {
  return paperMm >= 70 ? 560 : 384
}

function paperMmOf(preview: ReceiptPreview): 58 | 80 {
  return preview.paper_width_mm === 80 ? 80 : 58
}

function lineFontPx(size: string, base: number): number {
  if (size === 'lg') return base + 2
  if (size === 'sm') return base - 1
  return base
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/**
 * Chekni aniq piksel enida chizadi (termal boshi kengligi).
 * Chapdan 1–2 belgi kesilishini oldini olish uchun inset bor.
 */
export async function renderReceiptRaster(
  preview: ReceiptPreview,
): Promise<{ dataUrl: string; widthPx: number; heightPx: number; paperMm: 58 | 80 }> {
  const paperMm = paperMmOf(preview)
  const width = rasterWidthPx(paperMm)
  const inset = 10
  const contentW = width - inset * 2
  const baseFont = paperMm === 80 ? 15 : 13
  const lineGap = 3

  // Balandlikni oldindan taxminlash
  let estH = inset * 2 + 8
  for (const ln of preview.lines) {
    if (ln.kind === 'logo' && ln.logo_url) {
      estH += Math.round(contentW * ((ln.logo_width_percent ?? 40) / 100) * 0.55) + 8
    } else {
      estH += lineFontPx(ln.size, baseFont) + lineGap
    }
  }
  estH += 24

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.max(estH, 120)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas qo‘llab-quvvatlanmaydi')
  }

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#000000'
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'

  let y = inset

  const drawTextLine = (ln: ReceiptPreviewLine) => {
    const fontPx = lineFontPx(ln.size, baseFont)
    const weight = ln.bold ? '700' : '400'
    ctx.font = `${weight} ${fontPx}px "Consolas", "Courier New", monospace`
    const text = ln.text || ' '
    // Monospace: belgi eni ≈ fontPx * 0.6
    ctx.fillText(text, inset, y, contentW)
    y += fontPx + lineGap
  }

  for (const ln of preview.lines) {
    if (ln.kind === 'logo' && ln.logo_url) {
      const pct = Math.min(100, Math.max(10, ln.logo_width_percent ?? 40)) / 100
      const maxW = Math.round(contentW * pct)
      const img = await loadImage(ereceiptImageSrc(ln.logo_url))
      if (img && img.width > 0) {
        const scale = Math.min(1, maxW / img.width)
        const w = Math.round(img.width * scale)
        const h = Math.round(img.height * scale)
        const x = inset + Math.round((contentW - w) / 2)
        ctx.drawImage(img, x, y, w, h)
        y += h + 8
      }
      continue
    }
    drawTextLine(ln)
  }

  y += 12
  // Ortiqcha bo‘sh joyni kesish
  const finalH = Math.min(canvas.height, Math.max(y + inset, 80))
  if (finalH < canvas.height) {
    const cropped = document.createElement('canvas')
    cropped.width = width
    cropped.height = finalH
    const c2 = cropped.getContext('2d')
    if (c2) {
      c2.fillStyle = '#fff'
      c2.fillRect(0, 0, width, finalH)
      c2.drawImage(canvas, 0, 0)
      return {
        dataUrl: cropped.toDataURL('image/png'),
        widthPx: width,
        heightPx: finalH,
        paperMm,
      }
    }
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthPx: width,
    heightPx: canvas.height,
    paperMm,
  }
}
