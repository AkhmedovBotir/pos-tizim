import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import { Eye, MessageSquare, Plus, Search, UserRound, Wallet } from 'lucide-react'
import {
  api,
  type CreditEntry,
  type Customer,
  type CustomerDetail,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { ExcelExportButton } from '@/shared/ui/ExcelExportButton'
import { Input } from '@/shared/ui/Input'
import { PhoneInput } from '@/shared/ui/PhoneInput'
import { Pagination } from '@/shared/ui/Pagination'
import { Modal } from '@/shared/ui/Modal'

const MODULE_ID = '02'

const ENTRY_LABEL: Record<string, string> = {
  charge: 'Nasiya savdo',
  payment: 'To‘lov',
  return: 'Qaytarish',
  adjustment: 'Tuzatish',
}

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })
}

function num(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  return Number.isNaN(n) ? 0 : n
}

export function CreditPage() {
  const { t } = useTranslation('pages')
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [items, setItems] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalDebt, setTotalDebt] = useState(0)
  const [debtors, setDebtors] = useState(0)
  const [search, setSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [debtOnly, setDebtOnly] = useState(true)

  const [selected, setSelected] = useState<Set<number>>(() => new Set())
  const [reminding, setReminding] = useState(false)
  const [remindMsg, setRemindMsg] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)

  const [detail, setDetail] = useState<CustomerDetail | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState<'cash' | 'card' | 'mixed'>('cash')
  const [payNote, setPayNote] = useState('')
  const [paying, setPaying] = useState(false)
  const [formError, setFormError] = useState('')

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
      const data = await api.listCustomers({
        page,
        page_size: pageSize,
        q: debouncedQ || undefined,
        debt_only: debtOnly,
      })
      setItems(data.items)
      setTotal(data.total)
      setPages(data.pages)
      setPage(data.page)
      setTotalDebt(num(data.total_debt))
      setDebtors(data.debtors_count)
      setSelected((prev) => {
        const ids = new Set(data.items.map((c) => c.id))
        const next = new Set<number>()
        for (const id of prev) {
          if (ids.has(id)) next.add(id)
        }
        return next
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    if (!allowed) return
    void load()
  }, [allowed, page, pageSize, debouncedQ, debtOnly])

  const selectableIds = useMemo(
    () =>
      items
        .filter((c) => num(c.balance) > 0 && Boolean((c.phone || '').trim()))
        .map((c) => c.id),
    [items],
  )

  const allSelected =
    selectableIds.length > 0 && selectableIds.every((id) => selected.has(id))

  const toggleOne = (id: number, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const toggleAll = (checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) {
        for (const id of selectableIds) next.add(id)
      } else {
        for (const id of selectableIds) next.delete(id)
      }
      return next
    })
  }

  const sendRemindSms = async () => {
    const ids = [...selected]
    if (ids.length === 0) {
      setRemindMsg('Avval qarzdorlarni belgilang')
      return
    }
    setReminding(true)
    setRemindMsg('')
    setError('')
    try {
      const res = await api.remindDebtorsSms(ids)
      setRemindMsg(
        `SMS: ${res.sent} yuborildi` +
          (res.failed ? `, ${res.failed} xato` : '') +
          (res.skipped ? `, ${res.skipped} o‘tkazib yuborildi` : ''),
      )
      if (res.sent > 0) setSelected(new Set())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'SMS yuborilmadi')
    } finally {
      setReminding(false)
    }
  }

  const openDetail = async (id: number) => {
    setFormError('')
    try {
      const d = await api.getCustomer(id)
      setDetail(d)
      setPayAmount(String(num(d.customer.balance) || ''))
      setPayMethod('cash')
      setPayNote('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mijoz ochilmadi')
    }
  }

  const createCustomer = async () => {
    if (!newName.trim()) {
      setFormError('Ism majburiy')
      return
    }
    setSavingCustomer(true)
    setFormError('')
    try {
      const c = await api.createCustomer({
        name: newName.trim(),
        phone: newPhone.trim() || null,
      })
      setCreateOpen(false)
      setNewName('')
      setNewPhone('')
      await load()
      await openDetail(c.id)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSavingCustomer(false)
    }
  }

  const submitPayment = async () => {
    if (!detail) return
    const amount = num(payAmount)
    if (amount <= 0) {
      setFormError('To‘lov summasini kiriting')
      return
    }
    setPaying(true)
    setFormError('')
    try {
      const d = await api.payCustomerDebt(detail.customer.id, {
        amount,
        pay_method: payMethod,
        note: payNote.trim() || null,
      })
      setDetail(d)
      setPayAmount('')
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'To‘lov xatosi')
    } finally {
      setPaying(false)
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title={t('credit.title', { defaultValue: 'Qarz daftari va Nasiya' })}
      description={t('credit.description', {
        defaultValue: 'Mijozlar qarzi, to‘lovlar va nasiya savdo hisobi.',
      })}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <ExcelExportButton
            scope="credit"
            filters={{ debt_only: debtOnly, q: debouncedQ || undefined }}
            label="Excel eksport"
            readyLabel="Excelni yuklab olish"
          />
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus size={16} />
            Yangi mijoz
          </Button>
        </div>
      }
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Box>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Jami qarz</p>
          <p className="mt-1 text-2xl font-semibold text-rose-700">{money(totalDebt)} so‘m</p>
        </Box>
        <Box>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Qarzdorlar</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{debtors}</p>
        </Box>
      </div>

      <Box title="Mijozlar" actions={<Wallet size={18} className="text-emerald-600" />}>
        <div className="mb-3 flex flex-wrap gap-2">
          <div className="relative min-w-0 sm:min-w-[12rem] flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ism yoki telefon..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={debtOnly}
              onChange={(e) => {
                setDebtOnly(e.target.checked)
                setPage(1)
              }}
            />
            Faqat qarzdorlar
          </label>
          <Button
            type="button"
            variant="secondary"
            disabled={reminding || selected.size === 0}
            onClick={() => void sendRemindSms()}
            title="Tanlangan qarzdorlarga eslatma SMS"
          >
            <MessageSquare size={16} />
            {reminding ? 'Yuborilmoqda...' : `SMS eslatma (${selected.size})`}
          </Button>
        </div>

        {remindMsg ? (
          <p className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {remindMsg}
          </p>
        ) : null}

        {error ? (
          <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">{t('common:loading')}</p>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Mijoz topilmadi</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="w-10 px-2 py-2">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      disabled={selectableIds.length === 0}
                      onChange={(e) => toggleAll(e.target.checked)}
                      aria-label="Hammasini tanlash"
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                    />
                  </th>
                  <th className="px-2 py-2 font-medium">Mijoz</th>
                  <th className="px-2 py-2 font-medium">Telefon</th>
                  <th className="px-2 py-2 text-right font-medium">Jami nasiya</th>
                  <th className="px-2 py-2 text-right font-medium">To‘lagan</th>
                  <th className="px-2 py-2 text-right font-medium">Qarz</th>
                  <th className="px-2 py-2 text-right font-medium">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {items.map((c) => {
                  const canSelect = num(c.balance) > 0 && Boolean((c.phone || '').trim())
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80">
                      <td className="px-2 py-2.5">
                        <input
                          type="checkbox"
                          checked={selected.has(c.id)}
                          disabled={!canSelect}
                          onChange={(e) => toggleOne(c.id, e.target.checked)}
                          aria-label={`${c.name} tanlash`}
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600 disabled:opacity-40"
                        />
                      </td>
                      <td className="px-2 py-2.5 font-medium text-slate-900">{c.name}</td>
                      <td className="px-2 py-2.5 text-slate-600">{c.phone || '—'}</td>
                      <td className="px-2 py-2.5 text-right text-slate-700">
                        {money(num(c.total_charged))}
                      </td>
                      <td className="px-2 py-2.5 text-right text-emerald-700">
                        {money(num(c.total_paid))}
                      </td>
                      <td className="px-2 py-2.5 text-right font-semibold text-rose-700">
                        {money(num(c.balance))}
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <Button
                          type="button"
                          variant="secondary"
                          className="!px-2.5 !py-2"
                          title="Ko‘rish"
                          aria-label="Ko‘rish"
                          onClick={() => void openDetail(c.id)}
                        >
                          <Eye size={15} />
                        </Button>
                      </td>
                    </tr>
                  )
                })}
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

      <Modal
        open={createOpen}
        onClose={() => !savingCustomer && setCreateOpen(false)}
        title="Yangi mijoz"
      >
        <div className="space-y-3">
          <Input
            label="Ism"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Masalan: Aliyev Vali"
          />
          <PhoneInput
            label="Telefon"
            value={newPhone}
            onChange={setNewPhone}
          />
          {formError && createOpen ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={savingCustomer} onClick={() => setCreateOpen(false)}>
              Bekor
            </Button>
            <Button type="button" disabled={savingCustomer} onClick={() => void createCustomer()}>
              {savingCustomer ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(detail)}
        onClose={() => !paying && setDetail(null)}
        title={detail ? detail.customer.name : 'Mijoz'}
        size="lg"
      >
        {detail ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-3">
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <UserRound size={18} className="text-emerald-600" />
                <span>{detail.customer.phone || 'Telefon yo‘q'}</span>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Qolgan qarz</p>
                <p className="text-xl font-semibold text-rose-700">
                  {money(num(detail.customer.balance))} so‘m
                </p>
              </div>
            </div>

            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <p className="rounded-xl border border-slate-100 px-3 py-2">
                Jami nasiya:{' '}
                <span className="font-medium">{money(num(detail.customer.total_charged))}</span>
              </p>
              <p className="rounded-xl border border-slate-100 px-3 py-2">
                Jami to‘lagan:{' '}
                <span className="font-medium text-emerald-700">
                  {money(num(detail.customer.total_paid))}
                </span>
              </p>
            </div>

            {num(detail.customer.balance) > 0 ? (
              <div className="space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3">
                <p className="text-sm font-medium text-slate-800">Qarz to‘lash</p>
                <Input
                  label="Summa"
                  type="number"
                  min={0}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['cash', 'Naqd'],
                      ['card', 'Karta'],
                      ['mixed', 'Aralash'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPayMethod(value)}
                      className={`rounded-xl px-3 py-2 text-sm font-medium ${
                        payMethod === value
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
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Ixtiyoriy"
                />
                {formError ? (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>
                ) : null}
                <Button type="button" disabled={paying} onClick={() => void submitPayment()}>
                  {paying ? 'Saqlanmoqda...' : 'To‘lovni qabul qilish'}
                </Button>
              </div>
            ) : (
              <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                Bu mijozda ochiq qarz yo‘q.
              </p>
            )}

            <div>
              <p className="mb-2 text-sm font-medium text-slate-800">Harakatlar tarixi</p>
              <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-sm">
                {detail.entries.length === 0 ? (
                  <li className="py-4 text-center text-slate-500">Hali yozuv yo‘q</li>
                ) : (
                  detail.entries.map((e: CreditEntry) => {
                    const amt = num(e.amount)
                    return (
                      <li key={e.id} className="flex justify-between gap-3 py-2">
                        <span>
                          <span className="font-medium text-slate-800">
                            {ENTRY_LABEL[e.entry_type] ?? e.entry_type}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500">
                            {new Date(e.created_at).toLocaleString('uz-UZ')} · {e.created_by_name}
                            {e.sale_id ? ` · savdo #${e.sale_id}` : ''}
                            {e.note ? ` · ${e.note}` : ''}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 font-semibold ${
                            amt > 0 ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {amt > 0 ? '+' : ''}
                          {money(amt)}
                        </span>
                      </li>
                    )
                  })
                )}
              </ul>
            </div>
          </div>
        ) : null}
      </Modal>
    </PageShell>
  )
}
