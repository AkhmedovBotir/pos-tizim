import { Clock, Plus, ShoppingCart, X } from 'lucide-react'
import type { HeldCart } from '@/shared/lib/api'

interface HeldCartsNavProps {
  cartCount: number
  cartTotal: number
  heldCarts: HeldCart[]
  onRestore: (held: HeldCart) => void
  onDelete: (id: string) => void
  onHoldCurrent: () => void
  onClearAll?: () => void
}

function money(n: number) {
  return n.toLocaleString('uz-UZ')
}

export function HeldCartsNav({
  cartCount,
  cartTotal,
  heldCarts,
  onRestore,
  onDelete,
  onHoldCurrent,
  onClearAll,
}: HeldCartsNavProps) {
  if (heldCarts.length === 0 && cartCount === 0) return null

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden select-none">
      {/* 1. Joriy faol savat tabi */}
      <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-emerald-500 bg-emerald-50/90 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-emerald-900 shadow-2xs shrink-0 select-none dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200">
        <ShoppingCart size={13} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
        <span>Joriy savat</span>
        {cartCount > 0 ? (
          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white">
            {cartCount} xil · {money(cartTotal)} so‘m
          </span>
        ) : (
          <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400">(bo‘sh)</span>
        )}
      </div>

      {/* 2. Saqlangan (Kutishdagi) savdolar tablari */}
      {heldCarts.map((item, idx) => (
        <div
          key={item.id}
          onClick={() => onRestore(item)}
          role="button"
          tabIndex={0}
          className="group inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-amber-400 hover:bg-amber-50/60 transition cursor-pointer shrink-0 select-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-amber-500/80 dark:hover:bg-slate-800"
          title="Ushbu savatni korzinkaga tiklash uchun bosing"
        >
          <Clock size={12} className="text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="font-bold text-slate-800 dark:text-slate-200">#{idx + 1}</span>
          <span className="text-slate-400 font-normal">·</span>
          <span className="text-slate-600 text-[11px] dark:text-slate-400">{item.heldAt}</span>
          <span className="font-black text-slate-900 ml-0.5 dark:text-slate-100">{money(item.total)}</span>
          {item.customer ? (
            <span className="text-[10px] text-emerald-700 max-w-[80px] truncate font-medium dark:text-emerald-400">
              ({item.customer.name})
            </span>
          ) : null}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onDelete(item.id)
            }}
            className="ml-1 rounded-md p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600 transition dark:text-slate-500 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
            title="Kutishdan o‘chirish"
          >
            <X size={12} />
          </button>
        </div>
      ))}

      {/* 3. Saqlab turish / Yangi savat ochish tugmasi */}
      {cartCount > 0 ? (
        <button
          type="button"
          onClick={onHoldCurrent}
          className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-amber-300 bg-amber-50/70 hover:bg-amber-100/80 px-2.5 py-1.5 text-xs font-bold text-amber-800 transition shrink-0 active:scale-95 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-900/50"
          title="Joriy savatni saqlab yangi savat ochish"
        >
          <Plus size={13} className="text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="hidden sm:inline">Saqlab yangi ochish</span>
          <span className="sm:hidden">Yangi</span>
        </button>
      ) : null}

      {/* 4. Hammasini tozalash (agar 3 tadan ko'p bo'lsa) */}
      {heldCarts.length > 2 && onClearAll ? (
        <button
          type="button"
          onClick={onClearAll}
          className="text-[11px] font-medium text-slate-400 hover:text-rose-600 transition shrink-0 ml-1 px-1 dark:text-slate-500 dark:hover:text-rose-400"
          title="Barcha kutishdagi savdolarni tozalash"
        >
          Tozalash
        </button>
      ) : null}
    </div>
  )
}
