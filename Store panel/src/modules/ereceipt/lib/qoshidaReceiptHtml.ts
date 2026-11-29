import i18n from '@/shared/i18n'
import { ereceiptImageSrc, type ReceiptPreview, type ReceiptTicketData } from '@/shared/lib/api'

function esc(text: string) {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function L(key: string, fallback: string) {
  return i18n.t(`ereceipt:${key}`, { defaultValue: fallback })
}

/** Qoshida Sotuvchi receiptPrinter.ts dizayni */
export function buildQoshidaPrintHtml(
  ticket: ReceiptTicketData,
  paperMm: 58 | 80 = 80,
): string {
  const maxW = paperMm === 80 ? 76 : 54
  const sum = L('sum', "so'm")
  const logoHtml =
    ticket.logo_url
      ? `<div class="logo"><img src="${ereceiptImageSrc(ticket.logo_url)}" alt="" style="width:${Math.min(100, Math.max(15, ticket.logo_width_percent || 40))}%" /></div>`
      : ''

  const extraHtml = (ticket.header_extra || [])
    .map((t) => `<p class="meta" style="text-align:center">${esc(t)}</p>`)
    .join('')

  const custPrefix = L('customer', 'Mijoz:')
  const customerHtml = ticket.customer_line
    ? `<p class="meta">${esc(custPrefix)} ${esc(
        ticket.customer_line.replace(/^(Mijoz|Мижоз|Клиент):\s*/i, ''),
      )}</p>`
    : ''

  const rows = (ticket.items || [])
    .map(
      (item) => `<tr>
        <td class="name">${esc(item.name)}</td>
        <td class="num">${esc(item.qty)}</td>
        <td class="num">${esc(item.price)}</td>
        <td class="num bold">${esc(item.total)}</td>
      </tr>`,
    )
    .join('')

  const paidBits: string[] = []
  if (ticket.discount) {
    paidBits.push(
      `<div class="sum"><span>${esc(L('discount', 'Chegirma:'))}</span><span>${esc(ticket.discount)} ${esc(sum)}</span></div>`,
    )
  }
  if (ticket.cash_amount) {
    paidBits.push(
      `<div class="sum"><span>${esc(L('cash', 'Qabul qilindi:'))}</span><span>${esc(ticket.cash_amount)} ${esc(sum)}</span></div>`,
    )
  }
  if (ticket.card_amount) {
    paidBits.push(
      `<div class="sum"><span>${esc(L('card', 'Karta:'))}</span><span>${esc(ticket.card_amount)} ${esc(sum)}</span></div>`,
    )
  }
  if (ticket.change_amount) {
    paidBits.push(
      `<div class="sum bold"><span>${esc(L('change', 'Qaytim:'))}</span><span>${esc(ticket.change_amount)} ${esc(sum)}</span></div>`,
    )
  }

  const itemsBlock = ticket.show_items
    ? `<hr>
  <table>
    <thead>
      <tr>
        <th>${esc(L('product', 'Mahsulot'))}</th>
        <th class="num">${esc(L('qty', 'Soni'))}</th>
        <th class="num">${esc(L('price', 'Narxi'))}</th>
        <th class="num">${esc(L('lineTotal', 'Jami'))}</th>
      </tr>
    </thead>
    <tbody>
      ${rows || `<tr><td colspan="4" style="text-align:center">${esc(L('noItems', "Mahsulot yo'q"))}</td></tr>`}
    </tbody>
  </table>`
    : ''

  const totalsBlock = ticket.show_totals
    ? `<hr>
  <div class="sum main-total">
    <span>${esc(L('grandTotal', "JAMI TO'LOV:"))}</span>
    <span>${esc(ticket.total)} ${esc(sum)}</span>
  </div>
  <div class="sum">
    <span>${esc(L('paymentType', "To'lov turi:"))}</span>
    <span class="bold">${esc(ticket.payment_label)}</span>
  </div>
  ${paidBits.join('')}`
    : ''

  const thanks = (ticket.footer_lines || [L('thanks', 'Xaridingiz uchun rahmat!')])
    .map((t) => `<p class="thanks">${esc(t)}</p>`)
    .join('')

  const qrSrc = ticket.qr_image_data_url
    ? ereceiptImageSrc(ticket.qr_image_data_url)
    : ''
  const qrCaption = (ticket.qr_caption || '').trim()
  const qrBlock =
    qrSrc || ticket.market_url
      ? `<div class="qr-block">
    ${qrCaption ? `<p class="qr-caption">${esc(qrCaption)}</p>` : ''}
    ${qrSrc ? `<img class="qr-img" src="${qrSrc}" alt="QR" />` : ''}
    ${!qrSrc && ticket.market_url ? `<p class="qr-url">${esc(ticket.market_url)}</p>` : ''}
  </div>`
      : ''

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title></title>
  <style>
    /* Termal rulon: faqat eni paperMm — A4 emas */
    @page {
      size: ${paperMm}mm auto;
      margin: 0;
    }
    @media print {
      @page {
        size: ${paperMm}mm auto;
        margin: 0 !important;
      }
      html, body {
        width: ${paperMm}mm !important;
        max-width: ${paperMm}mm !important;
        min-width: ${paperMm}mm !important;
        margin: 0 !important;
        padding: 0 !important;
        height: auto !important;
        background: #fff !important;
        transform: none !important;
        writing-mode: horizontal-tb !important;
      }
      body {
        padding: 2.5mm 2.5mm 14mm 2.5mm !important;
      }
      .ticket {
        width: 100% !important;
        max-width: 100% !important;
        transform: none !important;
      }
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    html {
      margin: 0;
      padding: 0;
      width: ${paperMm}mm;
      background: #fff;
      writing-mode: horizontal-tb;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.3;
      color: #000;
      margin: 0;
      padding: 3mm 4mm 14mm 4mm;
      width: ${paperMm}mm;
      max-width: ${paperMm}mm;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
      page-break-after: avoid !important;
      writing-mode: horizontal-tb;
      transform: none;
    }
    .ticket {
      width: 100%;
      max-width: ${maxW}mm;
      margin: 0 auto;
    }
    .logo { text-align: center; margin: 2px 0 4px; }
    .logo img { max-height: 48px; object-fit: contain; }
    .header-row {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 700;
      margin-bottom: 3px;
    }
    h1 {
      margin: 2px 0;
      text-align: center;
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 0.5px;
    }
    p { margin: 0; text-align: center; }
    .meta {
      text-align: left;
      font-size: 11px;
      margin: 1.5px 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 3px 0;
    }
    th {
      text-align: left;
      font-size: 11px;
      padding-bottom: 3px;
      border-bottom: 1px dashed #000;
    }
    th.num, td.num { text-align: right; }
    td {
      padding: 3px 0;
      vertical-align: top;
      font-size: 11px;
    }
    tbody tr:not(:last-child) td {
      border-bottom: 1px dashed #cbd5e1;
      padding-bottom: 3.5px;
    }
    td.name { word-break: break-word; padding-right: 4px; }
    .bold { font-weight: 700; }
    .sum {
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      margin: 2px 0;
    }
    .sum.main-total {
      font-size: 13px;
      font-weight: 800;
      margin: 3px 0;
    }
    .paid {
      text-align: center;
      font-weight: 800;
      font-size: 12px;
      margin-top: 4px;
      letter-spacing: 1px;
    }
    .thanks {
      text-align: center;
      font-size: 11px;
      font-weight: 600;
      margin-top: 3px;
      margin-bottom: 0 !important;
      padding-bottom: 0 !important;
    }
    .qr-block {
      text-align: center;
      margin: 6px 0 2px;
    }
    .qr-caption {
      font-size: 10.5px;
      font-weight: 600;
      margin: 0 0 4px;
      line-height: 1.25;
    }
    .qr-img {
      display: block;
      width: 42%;
      max-width: 160px;
      margin: 0 auto;
      image-rendering: pixelated;
    }
    .qr-url {
      font-size: 9px;
      word-break: break-all;
      margin: 2px 0 0;
    }
    hr {
      border: none;
      border-top: 1px dashed #000;
      margin: 4px 0;
    }
    .cut-line {
      border: none;
      border-top: 1.5px dashed #000 !important;
      margin-top: 8px !important;
      margin-bottom: 0 !important;
      width: 100%;
    }
    .seller {
      text-align: center;
      font-size: 11px;
      margin: 1.5px 0 2px;
    }
  </style>
</head>
<body>
  <div class="ticket">
  <div class="header-row">
    <span>${esc(ticket.check_label)}</span>
    <span>${esc(ticket.datetime)}</span>
  </div>
  ${logoHtml}
  <h1>${esc(ticket.shop_name)}</h1>
  ${
    (ticket.seller_name || '').trim()
      ? `<p class="seller">Sotuvchi: ${esc(ticket.seller_name)}</p>`
      : ''
  }
  ${extraHtml}
  ${customerHtml}
  ${itemsBlock}
  ${totalsBlock}
  <hr>
  <p class="paid">${esc(ticket.status_text)}</p>
  ${thanks}
  ${qrBlock}
  <hr class="cut-line">
  </div>
</body>
</html>`
}

export function paperMmFromPreview(preview: ReceiptPreview): 58 | 80 {
  return preview.paper_width_mm === 58 ? 58 : 80
}
