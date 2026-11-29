import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import { Search, ShieldAlert } from 'lucide-react'
import { api, type AuditEvent, type AuditSummary } from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Pagination } from '@/shared/ui/Pagination'

const MODULE_ID = '14'

const ACTION_LABEL: Record<string, string> = {
  sale_cancel: 'Savdo bekor',
  sale_discount: 'Chegirma',
  shift_cash_diff: 'Smena naqd farqi',
  expense_create: 'Xarajat qo‘shildi',
  expense_delete: 'Xarajat o‘chirildi',
  credit_payment: 'Qarz to‘lovi',
}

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

export function AuditPage() {
  const { t } = useTranslation('pages')
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const to = new Date()
  const from = new Date()
  from.setDate(from.getDate() - 29)
  const [dateFrom, setDateFrom] = useState(toInputDate(from))
  const [dateTo, setDateTo] = useState(toInputDate(to))
  const [action, setAction] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')

  const [summary, setSummary] = useState<AuditSummary | null>(null)
  const [items, setItems] = useState<AuditEvent[]>([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQ(search.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(t)
  }, [search])

  const load = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const params = { date_from: dateFrom, date_to: dateTo }
      const [s, list] = await Promise.all([
        api.auditSummary(params),
        api.listAuditEvents({
          ...params,
          page,
          page_size: pageSize,
          action: action || undefined,
          q: debouncedQ || undefined,
        }),
      ])
      setSummary(s)
      setItems(list.items)
      setTotal(list.total)
      setPages(list.pages)
      setPage(list.page)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    if (!allowed) return
    void load()
  }, [allowed, dateFrom, dateTo, page, pageSize, action, debouncedQ])

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title={t('audit.title', { defaultValue: 'Audit va xavfsizlik' })}
      description={t('audit.description', {
        defaultValue: 'Bekor savdolar, chegirmalar, smena farqlari va muhim amallar jurnali.',
      })}
    >
      <Box className="mb-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">Dan</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value)
                setPage(1)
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
                setDateTo(e.target.value)
                setPage(1)
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">Amal</span>
            <select
              value={action}
              onChange={(e) => {
                setAction(e.target.value)
                setPage(1)
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
            >
              <option value="">Barchasi</option>
              {Object.entries(ACTION_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <div className="relative min-w-0 sm:min-w-[12rem] flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Qidiruv..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>
      </Box>

      {error ? (
        <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      ) : null}

      {summary ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat
            label="Bekor savdolar"
            value={String(summary.cancels_count)}
            hint={`${money(num(summary.cancels_amount))} so‘m`}
            tone="rose"
          />
          <Stat
            label="Chegirmalar"
            value={String(summary.discounts_count)}
            hint={`${money(num(summary.discounts_amount))} so‘m`}
            tone="amber"
          />
          <Stat
            label="Smena farqlari"
            value={String(summary.shift_diff_count)}
            hint={`|Δ| ${money(num(summary.shift_diff_abs))} so‘m`}
            tone="slate"
          />
          <Stat
            label="Jami yozuvlar"
            value={String(summary.events_total)}
            hint="Tanlangan davr"
            tone="emerald"
          />
        </div>
      ) : null}

      <Box title="Audit jurnali" actions={<ShieldAlert size={18} className="text-emerald-600" />}>
        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">{t('common:loading')}</p>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Yozuv topilmadi</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-slate-100 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-2 py-2 font-medium">Vaqt</th>
                  <th className="px-2 py-2 font-medium">Amal</th>
                  <th className="px-2 py-2 font-medium">Tavsif</th>
                  <th className="px-2 py-2 font-medium">Kim</th>
                  <th className="px-2 py-2 text-right font-medium">Summa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {items.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/80">
                    <td className="px-2 py-2.5 whitespace-nowrap text-slate-600">
                      {new Date(e.created_at).toLocaleString('uz-UZ')}
                    </td>
                    <td className="px-2 py-2.5">
                      <span
                        className={`inline-flex rounded-lg px-2 py-0.5 text-xs font-medium ${
                          e.action === 'sale_cancel'
                            ? 'bg-rose-50 text-rose-700'
                            : e.action === 'sale_discount'
                              ? 'bg-amber-50 text-amber-800'
                              : e.action === 'shift_cash_diff'
                                ? 'bg-slate-100 text-slate-700'
                                : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {ACTION_LABEL[e.action] ?? e.action}
                      </span>
                    </td>
                    <td className="px-2 py-2.5">
                      <p className="font-medium text-slate-900">{e.summary}</p>
                      {e.detail ? <p className="text-xs text-slate-500">{e.detail}</p> : null}
                    </td>
                    <td className="px-2 py-2.5 text-slate-600">{e.created_by_name}</td>
                    <td className="px-2 py-2.5 text-right font-semibold text-slate-900">
                      {e.amount != null ? money(num(e.amount)) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={page}
          pages={pages}
          total={total}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size)
            setPage(1)
          }}
          disabled={loading}
          className="mt-4"
        />
      </Box>
    </PageShell>
  )
}

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: string
  hint: string
  tone: 'emerald' | 'rose' | 'amber' | 'slate'
}) {
  const tones = {
    emerald: 'border-emerald-100 bg-emerald-50/50',
    rose: 'border-rose-100 bg-rose-50/50',
    amber: 'border-amber-100 bg-amber-50/40',
    slate: 'border-slate-200 bg-slate-50',
  }
  return (
    <div className={`rounded-2xl border px-4 py-3 ${tones[tone]}`}>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold text-slate-900">{value}</p>
      <p className="mt-0.5 text-xs text-slate-500">{hint}</p>
    </div>
  )
}
