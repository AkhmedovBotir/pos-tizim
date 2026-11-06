import { useState } from 'react'
import { Plus, Search, UserCheck, X } from 'lucide-react'
import { Input } from '@/shared/ui/Input'
import { PhoneInput } from '@/shared/ui/PhoneInput'
import { Button } from '@/shared/ui/Button'
import type { Customer } from '@/shared/lib/api'

function money(n: number) {
  return n.toLocaleString('uz-UZ')
}

interface Props {
  selectedCustomer: Customer | null
  onClearCustomer: () => void
  onSelectCustomer: (c: Customer) => void
  customerQ: string
  onCustomerQChange: (v: string) => void
  customerResults: Customer[]
  newCustomerName: string
  newCustomerPhone: string
  onNewNameChange: (v: string) => void
  onNewPhoneChange: (v: string) => void
  onCreateCustomer: () => void
  creditPreview: number
  cashAmount: string
  cardAmount: string
  onCashChange: (v: string) => void
  onCardChange: (v: string) => void
}

export function CreditCheckoutPanel({
  selectedCustomer,
  onClearCustomer,
  onSelectCustomer,
  customerQ,
  onCustomerQChange,
  customerResults,
  newCustomerName,
  newCustomerPhone,
  onNewNameChange,
  onNewPhoneChange,
  onCreateCustomer,
  creditPreview,
  cashAmount,
  cardAmount,
  onCashChange,
  onCardChange,
}: Props) {
  const [showNewForm, setShowNewForm] = useState(false)

  return (
    <div className="space-y-1.5 rounded-lg border border-emerald-200/70 bg-emerald-50/40 p-2 dark:border-emerald-900/50 dark:bg-emerald-950/20">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
          Nasiya mijoz
        </p>
        {!selectedCustomer ? (
          <button
            type="button"
            onClick={() => setShowNewForm((v) => !v)}
            className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition ${
              showNewForm
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50 dark:bg-slate-800 dark:text-emerald-300 dark:ring-emerald-800/60 dark:hover:bg-slate-700'
            }`}
          >
            <Plus size={11} />
            Yangi
          </button>
        ) : null}
      </div>

      {selectedCustomer ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-2 py-1.5 dark:border-emerald-900/60 dark:bg-slate-800/80">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <UserCheck size={14} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">{selectedCustomer.name}</p>
              <button
                type="button"
                onClick={onClearCustomer}
                className="text-slate-400 hover:text-rose-600 p-0.5 dark:text-slate-500 dark:hover:text-rose-400"
                title="Mijozni bekor qilish"
              >
                <X size={12} />
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{selectedCustomer.phone}</p>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="relative">
            <Search
              size={13}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
            />
            <input
              value={customerQ}
              onChange={(e) => onCustomerQChange(e.target.value)}
              placeholder="Mijoz qidirish (ism yoki telefon)..."
              className="w-full rounded-md border border-slate-200 bg-white py-1.5 pr-2.5 pl-7 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          {customerResults.length > 0 ? (
            <ul className="max-h-28 overflow-y-auto rounded-md border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
              {customerResults.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-emerald-50 dark:hover:bg-slate-700/60"
                    onClick={() => onSelectCustomer(c)}
                  >
                    <span className="min-w-0 truncate font-medium dark:text-slate-200">{c.name}</span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">{c.phone}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {showNewForm ? (
            <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-white p-2 text-xs dark:border-emerald-900/60 dark:bg-slate-800">
              <Input
                label="Ism"
                className="!py-1 !px-2 !text-xs !rounded-md"
                value={newCustomerName}
                onChange={(e) => onNewNameChange(e.target.value)}
              />
              <PhoneInput
                label="Telefon"
                className="!py-1 !px-2 !text-xs !rounded-md"
                value={newCustomerPhone}
                onChange={onNewPhoneChange}
              />
              <div className="flex justify-end gap-1 pt-1">
                <Button
                  variant="secondary"
                  className="!py-0.5 !px-2 !text-xs !h-6"
                  onClick={() => setShowNewForm(false)}
                >
                  Bekor
                </Button>
                <Button
                  className="!py-0.5 !px-2 !text-xs !h-6"
                  onClick={() => {
                    onCreateCustomer()
                    setShowNewForm(false)
                  }}
                  disabled={!newCustomerName.trim()}
                >
                  Saqlash
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {selectedCustomer ? (
        <div className="space-y-1 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300">Nasiyaga qoladigan:</span>
            <b className="text-emerald-700 dark:text-emerald-400">{money(creditPreview)} so‘m</b>
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <div>
              <label className="text-[10px] text-slate-500 dark:text-slate-400">Oldindan naqd:</label>
              <input
                type="number"
                min={0}
                value={cashAmount}
                onChange={(e) => onCashChange(e.target.value)}
                placeholder="0"
                className="w-full h-6 rounded border border-slate-200 bg-white px-1.5 text-right text-xs font-semibold outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 dark:text-slate-400">Oldindan karta:</label>
              <input
                type="number"
                min={0}
                value={cardAmount}
                onChange={(e) => onCardChange(e.target.value)}
                placeholder="0"
                className="w-full h-6 rounded border border-slate-200 bg-white px-1.5 text-right text-xs font-semibold outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
