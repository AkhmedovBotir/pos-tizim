import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Check, TrendingDown, TrendingUp } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'

const MODULE_ID = '29'

function money(n: number) {
  return n.toLocaleString('uz-UZ')
}

export function AiPricingPage() {
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [items, setItems] = useState([
    {
      id: 1,
      name: 'Kungaboqar yog‘i Oila Tanlovi 1L',
      current_price: 18000,
      suggested_price: 16500,
      reason: 'Talab pasayishi va zaxirani tezlashtirish',
      impact: '+18% savdo hajmi',
      applied: false,
    },
    {
      id: 2,
      name: 'Snickers Super 80g',
      current_price: 8500,
      suggested_price: 9000,
      reason: 'Yuqori talab va past narx elastikligi',
      impact: '+6% sof foyda',
      applied: false,
    },
    {
      id: 3,
      name: 'Makaron Granmoro 400g',
      current_price: 7500,
      suggested_price: 7000,
      reason: 'Raqobatchilarda o‘rtacha narx 7,000 so‘m',
      impact: 'Raqobatbardoshlikni saqlash',
      applied: true,
    },
  ])

  if (!allowed) return <Navigate to="/" replace />

  const applyPrice = (id: number) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, applied: true, current_price: item.suggested_price } : item)),
    )
  }

  return (
    <PageShell
      title="AI dinamik aqlli narx"
      description="Talab elastikligi va qoldiq tezligiga qarab optimal narxlarni avtomatik hisoblash."
    >
      <div className="space-y-4">
        <Box title="AI tavsiya etgan optimal narxlar">
          <div className="space-y-3">
            {items.map((item) => {
              const diff = item.suggested_price - item.current_price
              const isUp = diff > 0

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1 max-w-lg">
                    <p className="font-bold text-slate-900 text-sm">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      Asos: <span className="font-medium text-slate-700">{item.reason}</span>
                    </p>
                    <p className="text-[11px] font-semibold text-emerald-700">
                      Kutilayotgan samara: {item.impact}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-xs text-slate-400 line-through">
                        {money(item.current_price)} so‘m
                      </p>
                      <p className="text-base font-black text-slate-900 flex items-center justify-end gap-1">
                        {money(item.suggested_price)} so‘m
                        {isUp ? (
                          <TrendingUp size={16} className="text-emerald-600" />
                        ) : (
                          <TrendingDown size={16} className="text-amber-600" />
                        )}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant={item.applied ? 'secondary' : 'primary'}
                      disabled={item.applied}
                      onClick={() => applyPrice(item.id)}
                      className="!text-xs !py-1.5 !h-8"
                    >
                      {item.applied ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <Check size={14} /> Qo‘llandi
                        </span>
                      ) : (
                        'Narxni tasdiqlash'
                      )}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </Box>
      </div>
    </PageShell>
  )
}
