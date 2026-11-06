import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Plus, Power, Tag, Trash2 } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'

const MODULE_ID = '25'

type PricingRule = {
  id: number
  title: string
  trigger: string
  discount_type: 'percent' | 'fixed'
  discount_value: number
  is_active: boolean
  applies_to: string
}

export function PricingRulesPage() {
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [rules, setRules] = useState<PricingRule[]>([
    {
      id: 1,
      title: 'Sekin aylanuvchi tovarlar chegirmasi',
      trigger: '30 kundan ortiq omborda qolib ketgan mahsulotlar',
      discount_type: 'percent',
      discount_value: 15,
      is_active: true,
      applies_to: 'Barcha toifalar',
    },
    {
      id: 2,
      title: 'Ulgurji hajm chegirmasi (Optom)',
      trigger: 'Bir xil tovardan 5 tadan ko‘p olinganda',
      discount_type: 'percent',
      discount_value: 7,
      is_active: true,
      applies_to: 'Ichimliklar, Shirinliklar',
    },
    {
      id: 3,
      title: 'Kechki soat aksiyasi (Happy Hour)',
      trigger: 'Har kuni 20:00 dan 22:00 gacha',
      discount_type: 'percent',
      discount_value: 10,
      is_active: false,
      applies_to: 'Non va pishiriqlar',
    },
  ])

  if (!allowed) return <Navigate to="/" replace />

  const toggleRule = (id: number) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, is_active: !r.is_active } : r)),
    )
  }

  const deleteRule = (id: number) => {
    setRules((prev) => prev.filter((r) => r.id !== id))
  }

  return (
    <PageShell
      title="Narxlarni dinamik boshqarish"
      description="Sekin aylanuvchi tovarlar chegirmasi, ulgurji narx qoidalari va avtomatik aksiyalar."
      actions={
        <Button className="!text-xs flex items-center gap-1.5">
          <Plus size={15} /> Yangi narx qoidasi
        </Button>
      }
    >
      <div className="space-y-4">
        <Box title="Faol narx qoidalari va aksiyalar">
          <div className="space-y-3">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className={`rounded-xl border p-4 transition flex flex-wrap items-center justify-between gap-3 ${
                  rule.is_active
                    ? 'border-emerald-200 bg-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 opacity-75'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ${
                        rule.discount_type === 'percent'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      <Tag size={12} />
                      -{rule.discount_value}%
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">{rule.title}</h3>
                  </div>
                  <p className="text-xs text-slate-500">
                    Shart: <span className="font-medium text-slate-700">{rule.trigger}</span>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Qo‘llanishi: {rule.applies_to}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleRule(rule.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      rule.is_active
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                    }`}
                  >
                    <Power size={13} />
                    {rule.is_active ? 'Faol' : 'O‘chirilgan'}
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteRule(rule.id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                    title="O‘chirish"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Box>
      </div>
    </PageShell>
  )
}
