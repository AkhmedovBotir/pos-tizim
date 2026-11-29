import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import {
  Banknote,
  BarChart3,
  CreditCard,
  Package,
  ReceiptText,
  RotateCcw,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  api,
  type DailyReportRow,
  type PaymentSlice,
  type ReportSummary,
  type TopProductRow,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { ExcelExportButton } from '@/shared/ui/ExcelExportButton'
import { AllSalesTab } from '../components/AllSalesTab'

const MODULE_ID = '07'

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })
}

function num(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  return Number.isNaN(n) ? 0 : n
}

function toInputDate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function presetRange(key: 'today' | '7d' | '30d' | 'month'): { from: string; to: string } {
  const to = new Date()
  const from = new Date()
  if (key === 'today') {
    /* same day */
  } else if (key === '7d') {
    from.setDate(from.getDate() - 6)
  } else if (key === '30d') {
    from.setDate(from.getDate() - 29)
  } else {
    from.setDate(1)
  }
  return { from: toInputDate(from), to: toInputDate(to) }
}

const PAY_COLOR: Record<string, string> = {
  cash: 'bg-emerald-500',
  card: 'bg-teal-500',
  credit: 'bg-amber-500',
}

export function ReportsPage() {
  const { t } = useTranslation('pages')
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  // Active tab state
  const [activeTab, setActiveTab] = useState<'summary' | 'sales'>('summary')

  const initial = presetRange('7d')
  const [dateFrom, setDateFrom] = useState(initial.from)
  const [dateTo, setDateTo] = useState(initial.to)
  const [preset, setPreset] = useState<'today' | '7d' | '30d' | 'month' | 'custom'>('7d')

  const [summary, setSummary] = useState<ReportSummary | null>(null)
  const [daily, setDaily] = useState<DailyReportRow[]>([])
  const [top, setTop] = useState<TopProductRow[]>([])
  const [payments, setPayments] = useState<PaymentSlice[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const params = { date_from: dateFrom, date_to: dateTo }
      const [s, d, t, p] = await Promise.all([
        api.reportSummary(params),
        api.reportDaily(params),
        api.reportTopProducts({ ...params, limit: 10 }),
        api.reportPayments(params),
      ])
      setSummary(s)
      setDaily(d.items)
      setTop(t.items)
      setPayments(p.items)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hisobot yuklanmadi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    if (!allowed || activeTab !== 'summary') return
    void load()
  }, [allowed, activeTab, dateFrom, dateTo])

  const maxDaily = useMemo(
    () => Math.max(1, ...daily.map((r) => num(r.sales_total))),
    [daily],
  )
  const maxTop = useMemo(() => Math.max(1, ...top.map((r) => num(r.revenue))), [top])

  const applyPreset = (key: 'today' | '7d' | '30d' | 'month') => {
    const r = presetRange(key)
    setPreset(key)
    setDateFrom(r.from)
    setDateTo(r.to)
  }

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title={t('reports.title', { defaultValue: 'Hisobotlar va tahlil' })}
      description={t('reports.description', {
        defaultValue:
          'Savdo ko‘rsatkichlari, tahliliy grafiklar, barcha savdolar jurnali va Excel eksport markazi.',
      })}
    >
      {/* 2 ta Tab Navigation */}
      <div className="mb-4 flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('summary')}
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
            activeTab === 'summary'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/20'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <BarChart3 size={17} />
          <span>Umumiy tahlil</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sales')}
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
            activeTab === 'sales'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/20'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ReceiptText size={17} />
          <span>Barcha savdolar</span>
          <span className="rounded-full bg-emerald-100/70 text-emerald-800 px-2 py-0.5 text-[11px] font-bold">
            Jurnal & Excel
          </span>
        </button>
      </div>

      {/* Tab 2: Barcha savdolar jurnali & Excel eksport */}
      {activeTab === 'sales' ? (
        <AllSalesTab />
      ) : (
        /* Tab 1: Umumiy tahlil */
        <>
          <Box className="mb-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['today', 'Bugun'],
                    ['7d', '7 kun'],
                    ['30d', '30 kun'],
                    ['month', 'Shu oy'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyPreset(key)}
                    className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
                      preset === key
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="block text-sm">
                <span className="mb-1 block text-slate-600">Dan</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setPreset('custom')
                    setDateFrom(e.target.value)
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-slate-600">Gacha</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setPreset('custom')
                    setDateTo(e.target.value)
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </label>
              <Button type="button" variant="secondary" disabled={loading} onClick={() => void load()}>
                Yangilash
              </Button>
              <ExcelExportButton
                scope="summary"
                filters={{ date_from: dateFrom, date_to: dateTo }}
                label="Excel eksport"
                readyLabel="Excelni yuklab olish"
              />
            </div>
          </Box>

          {error ? (
            <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
          ) : null}

          {loading && !summary ? (
            <p className="text-sm text-slate-500">{t('common:loading')}</p>
          ) : summary ? (
            <>
              <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
                <StatCard
                  icon={<Banknote size={18} />}
                  label="Jami savdo"
                  value={`${money(num(summary.sales_total))} so‘m`}
                  hint={`Chegirma: ${money(num(summary.discount_total))} · ${summary.sales_count} chek`}
                  tone="slate"
                />
                <StatCard
                  icon={<RotateCcw size={18} />}
                  label="Qaytarishlar"
                  value={`${money(num(summary.returns_total))} so‘m`}
                  hint={`${summary.returns_count} ta vozvrat`}
                  tone="rose"
                />
                <StatCard
                  icon={<TrendingUp size={18} />}
                  label="Sof savdo"
                  value={`${money(num(summary.net_sales))} so‘m`}
                  hint={`Jami − qaytarish · o‘rt. ${money(num(summary.avg_ticket))}`}
                  tone="emerald"
                />
                <StatCard
                  icon={<Package size={18} />}
                  label="Tannarx"
                  value={`${money(num(summary.cost_total))} so‘m`}
                  hint="Sotilgan mahsulot kelish narxi"
                  tone="slate"
                />
                <StatCard
                  icon={<Wallet size={18} />}
                  label="Sof foyda"
                  value={`${money(num(summary.gross_profit))} so‘m`}
                  hint="Sof savdo − tannarx"
                  tone={num(summary.gross_profit) >= 0 ? 'emerald' : 'rose'}
                />
                <StatCard
                  icon={<Wallet size={18} />}
                  label="Ochiq qarz"
                  value={`${money(num(summary.open_debt))} so‘m`}
                  hint={`Davrda to‘langan: ${money(num(summary.credit_payments))}`}
                  tone="amber"
                />
              </div>

              <div className="mb-4 grid gap-4 lg:grid-cols-3">
                <Box
                  title="To‘lov bo‘yicha"
                  className="lg:col-span-1"
                  actions={<CreditCard size={18} className="text-emerald-600" />}
                >
                  <ul className="space-y-3">
                    {payments.map((p) => (
                      <li key={p.method}>
                        <div className="mb-1 flex justify-between text-sm">
                          <span className="text-slate-600">{p.label}</span>
                          <span className="font-medium text-slate-900">
                            {money(num(p.amount))} · {num(p.share)}%
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${PAY_COLOR[p.method] ?? 'bg-slate-400'}`}
                            style={{ width: `${Math.min(100, num(p.share))}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs text-slate-500">
                    <div className="rounded-xl bg-emerald-50 px-2 py-2 text-emerald-800">
                      Naqd
                      <p className="mt-0.5 text-sm font-semibold">{money(num(summary.cash_total))}</p>
                    </div>
                    <div className="rounded-xl bg-teal-50 px-2 py-2 text-teal-800">
                      Karta
                      <p className="mt-0.5 text-sm font-semibold">{money(num(summary.card_total))}</p>
                    </div>
                    <div className="rounded-xl bg-amber-50 px-2 py-2 text-amber-900">
                      Nasiya
                      <p className="mt-0.5 text-sm font-semibold">{money(num(summary.credit_total))}</p>
                    </div>
                  </div>
                </Box>

                <Box
                  title="Kunlik savdo"
                  className="lg:col-span-2"
                  actions={<BarChart3 size={18} className="text-emerald-600" />}
                >
                  {daily.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">Ma’lumot yo‘q</p>
                  ) : (
                    <div className="space-y-3">
                      <div className="relative pt-6">
                        {/* Gorizontal yordamchi chiziqlar */}
                        <div className="pointer-events-none absolute inset-x-0 top-6 bottom-6 flex flex-col justify-between">
                          <div className="flex items-center border-b border-dashed border-slate-200">
                            <span className="text-[10px] font-mono text-slate-400 -translate-y-2.5">
                              {money(maxDaily)}
                            </span>
                          </div>
                          <div className="flex items-center border-b border-dashed border-slate-100">
                            <span className="text-[10px] font-mono text-slate-300 -translate-y-2.5">
                              {money(Math.round(maxDaily / 2))}
                            </span>
                          </div>
                          <div className="border-b border-slate-200" />
                        </div>

                        {/* Grafik ustunlari */}
                        <div className="relative flex h-40 items-end gap-2 pb-1 pl-12 pr-2">
                          {daily.map((row) => {
                            const val = num(row.sales_total)
                            const h = Math.max(val > 0 ? 6 : 2, (val / maxDaily) * 100)
                            return (
                              <div
                                key={row.day}
                                className="group relative flex h-full flex-1 flex-col items-center justify-end"
                              >
                                {/* Tooltip */}
                                <div className="pointer-events-none absolute -top-8 hidden rounded-lg bg-slate-900/90 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg group-hover:flex items-center gap-1.5 whitespace-nowrap z-20">
                                  <span className="text-slate-300">{row.day}:</span>
                                  <span className="font-bold text-emerald-400">{money(val)} so‘m</span>
                                  <span className="text-slate-400 text-[10px]">({row.sales_count} ta)</span>
                                </div>

                                {/* Ustun tepasidagi summa yorlig'i */}
                                {val > 0 ? (
                                  <span className="mb-1 text-[10px] font-semibold text-slate-500 opacity-80 group-hover:opacity-100 transition truncate max-w-full">
                                    {val >= 1000000
                                      ? `${(val / 1000000).toFixed(1)}M`
                                      : val >= 1000
                                      ? `${Math.round(val / 1000)}k`
                                      : val}
                                  </span>
                                ) : null}

                                {/* Ustun */}
                                <div
                                  className={`w-full max-w-[2.25rem] rounded-t-md transition-all duration-300 ${
                                    val > 0
                                      ? 'bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-xs group-hover:from-emerald-700 group-hover:to-emerald-500 group-hover:scale-y-[1.02]'
                                      : 'bg-slate-200/60'
                                  }`}
                                  style={{ height: `${h}%` }}
                                />
                              </div>
                            )
                          })}
                        </div>

                        {/* Sana yorliqlari */}
                        <div className="flex gap-2 pl-12 pr-2 pt-1 text-[10px] font-medium text-slate-400">
                          {daily.map((row) => (
                            <span key={row.day} className="flex-1 truncate text-center">
                              {row.day.slice(5)}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="overflow-x-auto pt-2">
                        <table className="w-full min-w-[32rem] text-left text-sm">
                          <thead className="text-xs uppercase text-slate-500">
                            <tr className="border-b border-slate-100">
                              <th className="px-2 py-2 font-medium">Sana</th>
                              <th className="px-2 py-2 text-right font-medium">Cheklar</th>
                              <th className="px-2 py-2 text-right font-medium">Savdo</th>
                              <th className="px-2 py-2 text-right font-medium">Qaytarish</th>
                              <th className="px-2 py-2 text-right font-medium">Sof</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {[...daily].reverse().map((row) => (
                              <tr key={row.day}>
                                <td className="px-2 py-2 text-slate-700">{row.day}</td>
                                <td className="px-2 py-2 text-right text-slate-600">{row.sales_count}</td>
                                <td className="px-2 py-2 text-right font-medium">
                                  {money(num(row.sales_total))}
                                </td>
                                <td className="px-2 py-2 text-right text-rose-600">
                                  {money(num(row.returns_total))}
                                </td>
                                <td className="px-2 py-2 text-right font-semibold text-emerald-700">
                                  {money(num(row.net_sales))}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </Box>
              </div>

              <Box title="Eng ko‘p sotilgan mahsulotlar" actions={<Package size={18} className="text-emerald-600" />}>
                {top.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">Ma’lumot yo‘q</p>
                ) : (
                  <ul className="space-y-3">
                    {top.map((item, idx) => (
                      <li key={`${item.product_id}-${idx}`}>
                        <div className="mb-1 flex items-start justify-between gap-3 text-sm">
                          <span className="min-w-0">
                            <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-600">
                              {idx + 1}
                            </span>
                            <span className="font-medium text-slate-900">{item.product_name}</span>
                            <span className="ml-2 text-xs text-slate-500">
                              × {num(item.qty).toLocaleString('uz-UZ')}
                            </span>
                          </span>
                          <span className="shrink-0 font-semibold text-emerald-700">
                            {money(num(item.revenue))}
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-teal-500"
                            style={{ width: `${(num(item.revenue) / maxTop) * 100}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Box>
            </>
          ) : null}
        </>
      )}
    </PageShell>
  )
}

function StatCard({
  icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: ReactNode
  label: string
  value: string
  hint: string
  tone: 'emerald' | 'slate' | 'rose' | 'amber'
}) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700',
    slate: 'bg-slate-100 text-slate-700',
    rose: 'bg-rose-50 text-rose-700',
    amber: 'bg-amber-50 text-amber-800',
  }
  return (
    <Box>
      <div className="flex items-start gap-3">
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${tones[tone]}`}>{icon}</span>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-0.5 truncate text-lg font-semibold text-slate-900">{value}</p>
          <p className="mt-0.5 text-xs text-slate-500">{hint}</p>
        </div>
      </div>
    </Box>
  )
}
