import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  api,
  type Expense,
  type ExpenseCategory,
  type ExpenseCreateInput,
  type FinanceOverview,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Pagination } from '@/shared/ui/Pagination'
import { Modal } from '@/shared/ui/Modal'

const MODULE_ID = '10'

const CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'rent', label: 'Ijara' },
  { value: 'salary', label: 'Ish haqi' },
  { value: 'utilities', label: 'Kommunal' },
  { value: 'supply', label: 'Ta’minot / xomashyo' },
  { value: 'transport', label: 'Transport' },
  { value: 'tax', label: 'Soliq / ruxsatnoma' },
  { value: 'other', label: 'Boshqa' },
]

const PAY_LABEL: Record<string, string> = {
  cash: 'Naqd',
  card: 'Karta',
  transfer: 'O‘tkazma',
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

function presetRange(key: 'today' | '7d' | '30d' | 'month') {
  const to = new Date()
  const from = new Date()
  if (key === 'today') {
    /* same */
  } else if (key === '7d') {
    from.setDate(from.getDate() - 6)
  } else if (key === '30d') {
    from.setDate(from.getDate() - 29)
  } else {
    from.setDate(1)
  }
  return { from: toInputDate(from), to: toInputDate(to) }
}

const emptyForm = (): ExpenseCreateInput => ({
  category: 'other',
  title: '',
  amount: 0,
  pay_method: 'cash',
  spent_on: toInputDate(new Date()),
  note: null,
})

export function FinancePage() {
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const initial = presetRange('30d')
  const [dateFrom, setDateFrom] = useState(initial.from)
  const [dateTo, setDateTo] = useState(initial.to)
  const [preset, setPreset] = useState<'today' | '7d' | '30d' | 'month' | 'custom'>('30d')
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')

  const [overview, setOverview] = useState<FinanceOverview | null>(null)
  const [items, setItems] = useState<Expense[]>([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)
  const [form, setForm] = useState<ExpenseCreateInput>(emptyForm())
  const [amountStr, setAmountStr] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [deleteId, setDeleteId] = useState<number | null>(null)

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
      const [ov, list] = await Promise.all([
        api.financeOverview(params),
        api.listExpenses({
          ...params,
          page,
          page_size: pageSize,
          category: category || undefined,
          q: debouncedQ || undefined,
        }),
      ])
      setOverview(ov)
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
  }, [allowed, dateFrom, dateTo, page, pageSize, category, debouncedQ])

  const applyPreset = (key: 'today' | '7d' | '30d' | 'month') => {
    const r = presetRange(key)
    setPreset(key)
    setDateFrom(r.from)
    setDateTo(r.to)
    setPage(1)
  }

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm())
    setAmountStr('')
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (row: Expense) => {
    setEditing(row)
    setForm({
      category: (CATEGORIES.some((c) => c.value === row.category)
        ? row.category
        : 'other') as ExpenseCategory,
      title: row.title,
      amount: num(row.amount),
      pay_method: (['cash', 'card', 'transfer'].includes(row.pay_method)
        ? row.pay_method
        : 'cash') as ExpenseCreateInput['pay_method'],
      spent_on: row.spent_on,
      note: row.note,
    })
    setAmountStr(String(num(row.amount)))
    setFormError('')
    setFormOpen(true)
  }

  const submitForm = async () => {
    const amount = num(amountStr)
    if (!form.title.trim()) {
      setFormError('Sarlavha majburiy')
      return
    }
    if (amount <= 0) {
      setFormError('Summa 0 dan katta bo‘lsin')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const payload: ExpenseCreateInput = {
        ...form,
        title: form.title.trim(),
        amount,
        note: form.note?.trim() || null,
      }
      if (editing) {
        await api.updateExpense(editing.id, payload)
      } else {
        await api.createExpense(payload)
      }
      setFormOpen(false)
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (deleteId == null) return
    try {
      await api.deleteExpense(deleteId)
      setDeleteId(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'O‘chirish xatosi')
      setDeleteId(null)
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  const profit = overview ? num(overview.profit) : 0

  return (
    <PageShell
      title="Moliya va xarajatlar"
      description="Sof foyda = sof savdo − xarajatlar. Xarajatlarni yozib boring."
      actions={
        <Button type="button" onClick={openCreate}>
          <Plus size={16} />
          Xarajat qo‘shish
        </Button>
      }
    >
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
                className={`rounded-xl px-3 py-2 text-sm font-medium ${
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
                setPreset('custom')
                setDateTo(e.target.value)
                setPage(1)
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </label>
        </div>
      </Box>

      {error ? (
        <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      ) : null}

      {overview ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat
            icon={<TrendingUp size={18} />}
            label="Sof savdo"
            value={`${money(num(overview.net_sales))} so‘m`}
            hint={`Savdo ${money(num(overview.sales_total))} − qaytarish ${money(num(overview.returns_total))}`}
            tone="emerald"
          />
          <Stat
            icon={<TrendingDown size={18} />}
            label="Xarajatlar"
            value={`${money(num(overview.expenses_total))} so‘m`}
            hint="Tanlangan davr"
            tone="rose"
          />
          <Stat
            icon={<Wallet size={18} />}
            label="Sof foyda"
            value={`${money(profit)} so‘m`}
            hint={profit >= 0 ? 'Foyda' : 'Zarar'}
            tone={profit >= 0 ? 'emerald' : 'rose'}
          />
          <Stat
            icon={<Wallet size={18} />}
            label="Ochiq qarz"
            value={`${money(num(overview.open_debt))} so‘m`}
            hint={`Davrda to‘langan: ${money(num(overview.credit_payments))}`}
            tone="amber"
          />
        </div>
      ) : null}

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Box title="Xarajat kategoriyalari" className="lg:col-span-1">
          {!overview || overview.by_category.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Hali xarajat yo‘q</p>
          ) : (
            <ul className="space-y-3">
              {overview.by_category.map((c) => (
                <li key={c.category}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-600">{c.label}</span>
                    <span className="font-medium text-slate-900">
                      {money(num(c.amount))} · {num(c.share)}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-rose-400"
                      style={{ width: `${Math.min(100, num(c.share))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Box>

        <Box title="Xarajatlar ro‘yxati" className="lg:col-span-2">
          <div className="mb-3 flex flex-wrap gap-2">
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
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value)
                setPage(1)
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
            >
              <option value="">Barcha kategoriya</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Yuklanmoqda...</p>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Xarajat topilmadi</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="border-b border-slate-100 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-2 py-2 font-medium">Sana</th>
                    <th className="px-2 py-2 font-medium">Nomi</th>
                    <th className="px-2 py-2 font-medium">Kategoriya</th>
                    <th className="px-2 py-2 font-medium">To‘lov</th>
                    <th className="px-2 py-2 text-right font-medium">Summa</th>
                    <th className="px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {items.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/80">
                      <td className="px-2 py-2.5 text-slate-600">{row.spent_on}</td>
                      <td className="px-2 py-2.5">
                        <p className="font-medium text-slate-900">{row.title}</p>
                        {row.note ? (
                          <p className="text-xs text-slate-500">{row.note}</p>
                        ) : null}
                      </td>
                      <td className="px-2 py-2.5 text-slate-600">
                        {CATEGORIES.find((c) => c.value === row.category)?.label ?? row.category}
                      </td>
                      <td className="px-2 py-2.5 text-slate-600">
                        {PAY_LABEL[row.pay_method] ?? row.pay_method}
                      </td>
                      <td className="px-2 py-2.5 text-right font-semibold text-rose-700">
                        −{money(num(row.amount))}
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                            onClick={() => openEdit(row)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setDeleteId(row.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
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
      </div>

      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={editing ? 'Xarajatni tahrirlash' : 'Yangi xarajat'}
      >
        <div className="space-y-3">
          <Input
            label="Sarlavha"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Masalan: Do‘kon ijara"
          />
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-slate-700">Kategoriya</span>
            <select
              value={form.category}
              onChange={(e) =>
                setForm((f) => ({ ...f, category: e.target.value as ExpenseCategory }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <Input
            label="Summa"
            type="number"
            min={0}
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            placeholder="0"
          />
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-slate-700">Sana</span>
            <input
              type="date"
              value={form.spent_on}
              onChange={(e) => setForm((f) => ({ ...f, spent_on: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['cash', 'Naqd'],
                ['card', 'Karta'],
                ['transfer', 'O‘tkazma'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setForm((f) => ({ ...f, pay_method: value }))}
                className={`rounded-xl px-3 py-2 text-sm font-medium ${
                  form.pay_method === value
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <Input
            label="Izoh"
            value={form.note ?? ''}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            placeholder="Ixtiyoriy"
          />
          {formError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setFormOpen(false)}>
              Bekor
            </Button>
            <Button type="button" disabled={saving} onClick={() => void submitForm()}>
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={deleteId != null}
        onClose={() => setDeleteId(null)}
        title="Xarajatni o‘chirish"
      >
        <p className="mb-4 text-sm text-slate-600">Bu yozuvni o‘chirasizmi? Qaytarib bo‘lmaydi.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setDeleteId(null)}>
            Bekor
          </Button>
          <Button type="button" variant="danger" onClick={() => void confirmDelete()}>
            O‘chirish
          </Button>
        </div>
      </Modal>
    </PageShell>
  )
}

function Stat({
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
  tone: 'emerald' | 'rose' | 'amber'
}) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700',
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
