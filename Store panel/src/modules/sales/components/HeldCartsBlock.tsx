import { Clock, ShoppingCart, Trash2, User, ArrowUpRight } from 'lucide-react'
import type { Customer, PaymentMethod } from '@/shared/lib/api'

export type CartLine = {
  stock_item_id: number
  product_id: number
  product_name: string
  product_barcode: string | null
  image_url?: string | null
  sell_price: number
  qty: number
  max_qty: number
}

export type HeldCart = {
  id: string
  heldAt: string
  date: string
  lines: CartLine[]
  total: number
  subtotal: number
  totalQty: number
  paymentMethod: PaymentMethod
  cashAmount: string
  cardAmount: string
  discount: string
  customer: Customer | null
  redeemPoints: string
}

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })
}

interface HeldCartsBlockProps {
  heldCarts: HeldCart[]
  onRestore: (held: HeldCart) => void
  onDelete: (id: string) => void
  onClearAll?: () => void
}

export function HeldCartsBlock({
  heldCarts,
  onRestore,
  onDelete,
  onClearAll,
}: HeldCartsBlockProps) {
  if (heldCarts.length === 0) return null

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 shadow-xs space-y-2.5">
      {/* Sarlavha */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock size={16} className="text-amber-600" />
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
            Kutishdagi savdolar
          </h3>
          <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-800">
            {heldCarts.length} ta
          </span>
        </div>
        {heldCarts.length > 1 && onClearAll ? (
          <button
            type="button"
            onClick={onClearAll}
            className="text-[11px] text-slate-400 hover:text-rose-600 transition"
          >
            Hammasini o‘chirish
          </button>
        ) : null}
      </div>

      {/* Kartochkalar ro'yxati - Grid shaklida */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
        {heldCarts.map((item, index) => {
          const itemsSummary = item.lines
            .slice(0, 3)
            .map((l) => `${l.product_name} (${l.qty})`)
            .join(', ')
          const remainingCount = item.lines.length - 3

          return (
            <div
              key={item.id}
              onClick={() => onRestore(item)}
              role="button"
              tabIndex={0}
              className="group relative cursor-pointer rounded-xl border border-slate-200 bg-white p-3 shadow-2xs transition hover:border-emerald-400 hover:shadow-md hover:bg-emerald-50/30 flex flex-col justify-between"
              title="Korzinkaga tiklash uchun bosing"
            >
              {/* Card Header: sequence, time, delete */}
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 mb-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                    <span className="font-bold text-slate-700">#{index + 1}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <Clock size={11} className="text-amber-600" />
                      {item.heldAt}
                    </span>
                    {item.customer ? (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium truncate max-w-[120px]">
                          <User size={11} />
                          {item.customer.name}
                        </span>
                      </>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelete(item.id)
                    }}
                    className="rounded p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-600"
                    title="Kutishdan o‘chirish"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                {/* Card Sum & Qty */}
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-extrabold text-slate-900 group-hover:text-emerald-700 transition">
                    {money(item.total)} <span className="text-[11px] font-normal text-slate-500">so‘m</span>
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    {item.lines.length} xil · {item.totalQty} dona
                  </span>
                </div>

                {/* Products Preview */}
                <p className="mt-1 text-[11px] text-slate-500 line-clamp-1">
                  {itemsSummary}
                  {remainingCount > 0 ? ` +${remainingCount} ta boshqa` : ''}
                </p>
              </div>

              {/* Action Hint Footer */}
              <div className="mt-2.5 flex items-center justify-between pt-1.5 border-t border-slate-50 text-[11px]">
                <span className="text-slate-400 group-hover:text-emerald-600 font-medium inline-flex items-center gap-1">
                  <ShoppingCart size={12} />
                  Korzinkaga tiklash
                </span>
                <span className="inline-flex items-center text-emerald-600 opacity-0 group-hover:opacity-100 transition font-semibold">
                  Tiklash <ArrowUpRight size={13} />
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

