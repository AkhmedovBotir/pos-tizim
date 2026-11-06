import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'

const MODULE_ID = '16'

type InstallmentPlan = {
  id: number
  customer_name: string
  phone: string
  product_name: string
  total_amount: number
  months: number
  monthly_payment: number
  paid_months: number
  status: 'active' | 'completed' | 'overdue'
}

const INITIAL_PLANS: InstallmentPlan[] = [
  {
    id: 1,
    customer_name: 'Anvar Karimov',
    phone: '+998 90 123 45 67',
    product_name: 'Smartfon Redmi Note 13 Pro',
    total_amount: 3600000,
    months: 6,
    monthly_payment: 600000,
    paid_months: 2,
    status: 'active',
  },
  {
    id: 2,
    customer_name: 'Dilshod Raximov',
    phone: '+998 93 987 65 43',
    product_name: 'Televizor Artel 43 Smart',
    total_amount: 4200000,
    months: 12,
    monthly_payment: 350000,
    paid_months: 12,
    status: 'completed',
  },
]

function money(n: number) {
  return n.toLocaleString('uz-UZ')
}

export function InstallmentsPage() {
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [plans] = useState<InstallmentPlan[]>(INITIAL_PLANS)
  const [search, setSearch] = useState('')
  const [calcAmount, setCalcAmount] = useState('3000000')
  const [calcMonths, setCalcMonths] = useState('6')
  const [calcMarkup, setCalcMarkup] = useState('10')

  if (!allowed) return <Navigate to="/" replace />

  const amountN = Number(calcAmount) || 0
  const monthsN = Number(calcMonths) || 1
  const markupN = Number(calcMarkup) || 0
  const totalWithMarkup = amountN * (1 + markupN / 100)
  const monthlyCalc = Math.round(totalWithMarkup / monthsN)

  const filtered = plans.filter(
    (p) =>
      p.customer_name.toLowerCase().includes(search.toLowerCase()) ||
      p.phone.includes(search) ||
      p.product_name.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <PageShell
      title="Muddatli to‘lov va bo‘lib to‘lash"
      description="Bo‘lib to‘lash shartnomalari, to‘lov grafigi va kalkulyator."
    >
      <div className="grid gap-4 lg:grid-cols-12 items-start">
        {/* Shartnomalar ro'yxati */}
        <div className="lg:col-span-8 space-y-3">
          <Box title="Mavjud shartnomalar">
            <div className="mb-3 flex items-center justify-between gap-3">
              <label className="relative flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Mijoz, telefon yoki tovar..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
              </label>
              <Button type="button" className="!text-xs !py-1.5 !h-8 flex items-center gap-1">
                <Plus size={14} /> Yangi shartnoma
              </Button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Mijoz</th>
                    <th className="px-3 py-2.5">Mahsulot</th>
                    <th className="px-3 py-2.5 text-right">Summa</th>
                    <th className="px-3 py-2.5 text-center">Muddat</th>
                    <th className="px-3 py-2.5 text-right">Oylik to‘lov</th>
                    <th className="px-3 py-2.5 text-center">Holat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{item.customer_name}</p>
                        <p className="text-[11px] text-slate-400">{item.phone}</p>
                      </td>
                      <td className="px-3 py-2.5 font-medium">{item.product_name}</td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                        {money(item.total_amount)} so‘m
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className="font-medium">{item.paid_months}</span> / {item.months} oy
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">
                        {money(item.monthly_payment)} so‘m
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            item.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.status === 'overdue'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {item.status === 'completed'
                            ? 'Yopilgan'
                            : item.status === 'overdue'
                              ? 'Qarzdor'
                              : 'Faol'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Box>
        </div>

        {/* Kalkulyator & Sozlama */}
        <div className="lg:col-span-4 space-y-3">
          <Box title="Muddatli to‘lov kalkulyatori">
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="text-slate-600 font-medium">Boshlang‘ich summa (so‘m)</label>
                <input
                  type="number"
                  value={calcAmount}
                  onChange={(e) => setCalcAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-sm font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-600 font-medium">Muddat (oy)</label>
                  <select
                    value={calcMonths}
                    onChange={(e) => setCalcMonths(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-xs font-semibold outline-none focus:border-emerald-500 bg-white"
                  >
                    <option value="3">3 oy</option>
                    <option value="6">6 oy</option>
                    <option value="9">9 oy</option>
                    <option value="12">12 oy</option>
                    <option value="24">24 oy</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-600 font-medium">Ustama (%)</label>
                  <input
                    type="number"
                    value={calcMarkup}
                    onChange={(e) => setCalcMarkup(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-xs font-semibold outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-1.5 mt-2">
                <div className="flex justify-between text-slate-600">
                  <span>Jami to‘lov summasi:</span>
                  <span className="font-bold text-slate-900">{money(totalWithMarkup)} so‘m</span>
                </div>
                <div className="flex justify-between items-baseline text-slate-700">
                  <span className="font-medium">Oylik to‘lov:</span>
                  <span className="text-base font-extrabold text-emerald-700">
                    {money(monthlyCalc)} so‘m / oy
                  </span>
                </div>
              </div>
            </div>
          </Box>
        </div>
      </div>
    </PageShell>
  )
}
