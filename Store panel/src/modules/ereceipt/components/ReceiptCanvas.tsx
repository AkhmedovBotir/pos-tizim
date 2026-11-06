import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { ereceiptImageSrc, type ReceiptBlock } from '@/shared/lib/api'

const SAMPLE: Record<string, string> = {
  store_name: 'Namuna do‘kon',
  store_phone: '+998 90 000 00 00',
  store_address: 'Namuna ko‘chasi 1',
  store_city: 'Toshkent',
  branch_name: 'Asosiy',
  sale_id: '1001',
  date: '24.10.2026',
  time: '13:05',
  cashier: 'Kassir',
  payment_method: 'Naqd',
  customer_name: 'Mijoz',
  customer_phone: '+998 91 111 11 11',
  subtotal: '150 000.00',
  discount: '5 000.00',
  total: '145 000.00',
  cash_amount: '150 000.00',
  card_amount: '0.00',
  change_amount: '5 000.00',
}

const SAMPLE_ITEMS = [
  { name: 'Non', qty: '2', price: '5 000.00', total: '10 000.00' },
  { name: 'Sut 1L', qty: '1', price: '12 000.00', total: '12 000.00' },
  { name: 'English Tea', qty: '1', price: '45 000.00', total: '45 000.00' },
]

function fill(text: string) {
  let out = text || ''
  for (const [k, v] of Object.entries(SAMPLE)) {
    out = out.replaceAll(`{{${k}}}`, v)
  }
  return out
}

function alignClass(align?: string | null) {
  if (align === 'center') return 'text-center'
  if (align === 'right') return 'text-right'
  return 'text-left'
}

function sizeClass(size?: string | null) {
  if (size === 'lg') return 'text-[13px]'
  if (size === 'sm') return 'text-[10px]'
  return 'text-[11px]'
}

function dividerChar(style?: string | null) {
  if (style === 'equals' || style === 'double') return '='
  if (style === 'space') return ' '
  return '-'
}

type Props = {
  blocks: ReceiptBlock[]
  activeBlockId: string | null
  logoUrl: string | null
  logoWidthPercent: number
  charsPerLine: number
  onSelect: (id: string) => void
  onMove: (id: string, dir: -1 | 1) => void
  onRemove: (id: string) => void
}

function BlockBody({
  block,
  logoUrl,
  logoWidthPercent,
  charsPerLine,
}: {
  block: ReceiptBlock
  logoUrl: string | null
  logoWidthPercent: number
  charsPerLine: number
}) {
  if (block.type === 'logo') {
    if (!logoUrl) {
      return <p className="py-2 text-center text-[10px] text-slate-400">Logo yo‘q — o‘ngdan yuklang</p>
    }
    return (
      <div className="flex justify-center py-1">
        <img
          src={ereceiptImageSrc(logoUrl)}
          alt="Logo"
          className="object-contain"
          style={{ width: `${logoWidthPercent}%`, maxHeight: 72 }}
        />
      </div>
    )
  }

  if (block.type === 'divider') {
    const ch = dividerChar(block.style)
    return (
      <div className="overflow-hidden whitespace-pre font-mono text-[10px] leading-tight text-slate-700">
        {ch.repeat(Math.max(8, charsPerLine))}
      </div>
    )
  }

  if (block.type === 'text') {
    return (
      <div
        className={`whitespace-pre-wrap font-mono leading-[1.35] ${alignClass(block.align)} ${sizeClass(block.size)} ${
          block.bold ? 'font-bold' : ''
        }`}
      >
        {fill(block.content || '') || (
          <span className="text-slate-400">Matn yozing…</span>
        )}
      </div>
    )
  }

  if (block.type === 'meta') {
    const fields = block.fields ?? ['sale_id', 'date', 'cashier']
    const map: Record<string, [string, string]> = {
      sale_id: ['Chek', SAMPLE.sale_id],
      date: ['Sana', SAMPLE.date],
      time: ['Vaqt', SAMPLE.time],
      cashier: ['Kassir', SAMPLE.cashier],
      branch: ['Filial', SAMPLE.branch_name],
      payment: ['To‘lov', SAMPLE.payment_method],
      customer: ['Mijoz', SAMPLE.customer_name],
    }
    return (
      <div
        className={`space-y-0.5 font-mono ${alignClass(block.align)} ${sizeClass(block.size || 'sm')} ${
          block.bold ? 'font-bold' : ''
        }`}
      >
        {fields.map((f) => {
          const row = map[f]
          if (!row) return null
          return (
            <div key={f}>
              {row[0]}: {row[1]}
            </div>
          )
        })}
      </div>
    )
  }

  if (block.type === 'items') {
    const fields = block.fields ?? ['header', 'qty', 'price', 'total']
    const showHeader = fields.includes('header')
    const showQty = fields.includes('qty')
    const showPrice = fields.includes('price')
    const showTotal = fields.includes('total')
    return (
      <div className="font-mono text-[10px] leading-[1.35]">
        {showHeader ? (
          <>
            <div className="flex justify-between font-bold">
              <span>Mahsulot</span>
              {showTotal ? <span>Jami</span> : null}
            </div>
            <div className="overflow-hidden whitespace-pre">
              {'-'.repeat(Math.max(8, charsPerLine))}
            </div>
          </>
        ) : null}
        {SAMPLE_ITEMS.map((it) => (
          <div key={it.name} className="mb-1">
            <div className="flex justify-between gap-2">
              <span className="min-w-0 truncate">
                {showQty ? `${it.name} x${it.qty}` : it.name}
              </span>
              {showTotal ? <span className="shrink-0">{it.total}</span> : null}
            </div>
            {showPrice ? <div className="text-slate-500">  @ {it.price}</div> : null}
          </div>
        ))}
      </div>
    )
  }

  if (block.type === 'totals') {
    const fields = block.fields ?? [
      'subtotal',
      'discount',
      'total',
      'cash',
      'card',
      'change',
      'payment',
    ]
    const rows: { key: string; label: string; val: string; bold?: boolean }[] = [
      { key: 'subtotal', label: 'Oraliq', val: SAMPLE.subtotal },
      { key: 'discount', label: 'Chegirma', val: SAMPLE.discount },
      { key: 'total', label: 'JAMI', val: SAMPLE.total, bold: true },
      { key: 'cash', label: 'Naqd', val: SAMPLE.cash_amount },
      { key: 'card', label: 'Karta', val: SAMPLE.card_amount },
      { key: 'change', label: 'Qaytim', val: SAMPLE.change_amount },
      { key: 'payment', label: 'To‘lov', val: SAMPLE.payment_method },
    ]
    return (
      <div className="space-y-0.5 font-mono text-[10px] leading-[1.35]">
        {rows
          .filter((r) => fields.includes(r.key))
          .filter((r) => {
            if (['discount', 'cash', 'card', 'change'].includes(r.key) && r.val === '0.00') {
              return false
            }
            return true
          })
          .map((r) => (
            <div
              key={r.key}
              className={`flex justify-between gap-2 ${r.bold ? 'text-[11px] font-bold' : ''}`}
            >
              <span>{r.label}</span>
              <span>{r.val}</span>
            </div>
          ))}
      </div>
    )
  }

  return null
}

export function ReceiptCanvas({
  blocks,
  activeBlockId,
  logoUrl,
  logoWidthPercent,
  charsPerLine,
  onSelect,
  onMove,
  onRemove,
}: Props) {
  const widthPx = Math.min(360, Math.max(220, charsPerLine * 7.2))

  return (
    <div className="flex flex-col items-center">
      <div
        className="relative rounded-sm border border-slate-400/80 bg-[#f7f7f2] px-2 py-3 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.35)]"
        style={{ width: widthPx }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-3 bg-gradient-to-b from-white/50 to-transparent" />
        {blocks.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-400">
            Chapdan blok qo‘shing — chek shu yerda tuziladi
          </p>
        ) : (
          <ul className="space-y-1">
            {blocks.map((block, idx) => {
              const active = block.id === activeBlockId
              return (
                <li key={block.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelect(block.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') onSelect(block.id)
                    }}
                    className={`group relative rounded-md px-1.5 py-1 transition ${
                      active
                        ? 'bg-emerald-500/10 ring-2 ring-emerald-500'
                        : 'hover:bg-slate-900/5'
                    }`}
                  >
                    <div className="mb-0.5 flex items-center justify-between gap-1">
                      <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                        {idx + 1}. {block.type}
                      </span>
                      {active ? (
                        <span
                          className="flex gap-0.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="rounded p-0.5 text-slate-500 hover:bg-white"
                            title="Yuqoriga"
                            onClick={() => onMove(block.id, -1)}
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            className="rounded p-0.5 text-slate-500 hover:bg-white"
                            title="Pastga"
                            onClick={() => onMove(block.id, 1)}
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            className="rounded p-0.5 text-rose-600 hover:bg-white"
                            title="O‘chirish"
                            onClick={() => onRemove(block.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </span>
                      ) : null}
                    </div>
                    <BlockBody
                      block={block}
                      logoUrl={logoUrl}
                      logoWidthPercent={logoWidthPercent}
                      charsPerLine={charsPerLine}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <p className="mt-2 text-center text-[11px] text-slate-500">
        {charsPerLine} belgi/qator · blokni bosing — o‘ngda sozlang
      </p>
    </div>
  )
}
