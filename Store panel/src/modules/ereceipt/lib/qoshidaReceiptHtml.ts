import { ereceiptImageSrc, type ReceiptPreview, type ReceiptTicketData } from '@/shared/lib/api'

function esc(text: string) {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Qoshida Sotuvchi receiptPrinter.ts dizayni */
export function buildQoshidaPrintHtml(
  ticket: ReceiptTicketData,
  paperMm: 58 | 80 = 80,
): string {
  const maxW = paperMm === 80 ? 76 : 54
  const logoHtml =
    ticket.logo_url
      ? `<div class="logo"><img src="${ereceiptImageSrc(ticket.logo_url)}" alt="" style="width:${Math.min(100, Math.max(15, ticket.logo_width_percent || 40))}%" /></div>`
      : ''

  const extraHtml = (ticket.header_extra || [])
    .map((t) => `<p class="meta" style="text-align:center">${esc(t)}</p>`)
    .join('')

  const customerHtml = ticket.customer_line
    ? `<p class="meta">Mijoz: ${esc(ticket.customer_line.replace(/^Mijoz:\s*/i, ''))}</p>`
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
      `<div class="sum"><span>Chegirma:</span><span>${esc(ticket.discount)} so'm</span></div>`,
    )
  }
  if (ticket.cash_amount) {
    paidBits.push(
      `<div class="sum"><span>Qabul qilindi:</span><span>${esc(ticket.cash_amount)} so'm</span></div>`,
    )
  }
  if (ticket.card_amount) {
    paidBits.push(
      `<div class="sum"><span>Karta:</span><span>${esc(ticket.card_amount)} so'm</span></div>`,
    )
  }
  if (ticket.change_amount) {
    paidBits.push(
      `<div class="sum bold"><span>Qaytim:</span><span>${esc(ticket.change_amount)} so'm</span></div>`,
    )
  }

  const itemsBlock = ticket.show_items
    ? `<hr>
  <table>
    <thead>
      <tr>
        <th>Mahsulot</th>
        <th class="num">Soni</th>
        <th class="num">Narxi</th>
        <th class="num">Jami</th>
      </tr>
    </thead>
    <tbody>
      ${rows || '<tr><td colspan="4" style="text-align:center">Mahsulot yo\'q</td></tr>'}
    </tbody>
  </table>`
    : ''

  const totalsBlock = ticket.show_totals
    ? `<hr>
  <div class="sum main-total">
    <span>JAMI TO'LOV:</span>
    <span>${esc(ticket.total)} so'm</span>
  </div>
  <div class="sum">
    <span>To'lov turi:</span>
    <span class="bold">${esc(ticket.payment_label)}</span>
  </div>
  ${paidBits.join('')}`
    : ''

  const thanks = (ticket.footer_lines || ['Xaridingiz uchun rahmat!'])
    .map((t) => `<p class="thanks">${esc(t)}</p>`)
    .join('')

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title></title>
  <style>
    @page { size: ${paperMm}mm auto; margin: 0; }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      background: #fff;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.3;
      color: #000;
      padding: 3mm 4mm 0 4mm;
      width: 100%;
      max-width: ${maxW}mm;
      margin: 0 auto;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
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
    hr {
      border: none;
      border-top: 1px dashed #000;
      margin: 4px 0;
    }
    .cut-line {
      border: none;
      border-top: 1.5px dashed #000 !important;
      margin-top: 7px !important;
      margin-bottom: 2px !important;
      width: 100%;
    }
  </style>
</head>
<body>
  <div class="header-row">
    <span>${esc(ticket.check_label)}</span>
    <span>${esc(ticket.datetime)}</span>
  </div>
  ${logoHtml}
  <h1>${esc(ticket.shop_name)}</h1>
  <p class="meta" style="text-align: center; margin-bottom: 2px;">Sotuvchi: ${esc(ticket.seller_name)}</p>
  ${extraHtml}
  ${customerHtml}
  ${itemsBlock}
  ${totalsBlock}
  <hr>
  <p class="paid">${esc(ticket.status_text)}</p>
  ${thanks}
  <hr class="cut-line">
</body>
</html>`
}

export function paperMmFromPreview(preview: ReceiptPreview): 58 | 80 {
  return preview.paper_width_mm === 58 ? 58 : 80
}
