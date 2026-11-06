import { useEffect, useEffectEvent, useState } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Check,
  ClipboardList, Eye,
  PackagePlus,
  Search,
  Send,
  ShoppingCart,
  X,
} from 'lucide-react'
import {
  api,
  type Supplier,
  type SupplyOrder,
  type SupplySuggestion,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Pagination } from '@/shared/ui/Pagination'
import { Modal } from '@/shared/ui/Modal'

const MODULE_ID = '09'

const STATUS_LABEL: Record<string, string> = {
  draft: 'Qoralama',
  ordered: 'Yuborilgan',
  received: 'Qabul qilingan',
  cancelled: 'Bekor',
}

const REASON_LABEL: Record<string, string> = {
  low: 'Past qoldiq',
  sales: 'Savdo asosida',
  both: 'Past + savdo',
}

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })
}

function num(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  return Number.isNaN(n) ? 0 : n
}

type DraftLine = {
  key: string
  stock_item_id: number
  product_id: number
  product_name: string
  qty: string
  buy_price: string
}

export function SupplyPage() {
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [tab, setTab] = useState<'suggestions' | 'orders'>('suggestions')

  const [days, setDays] = useState(14)
  const [coverDays, setCoverDays] = useState(14)
  const [lowOnly, setLowOnly] = useState(false)
  const [suggestions, setSuggestions] = useState<SupplySuggestion[]>([])
  const [selected, setSelected] = useState<Record<number, boolean>>({})
  const [sugLoading, setSugLoading] = useState(false)
  const [sugError, setSugError] = useState('')

  const [orders, setOrders] = useState<SupplyOrder[]>([])
  const [ordLoading, setOrdLoading] = useState(false)
  const [ordError, setOrdError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [draftLines, setDraftLines] = useState<DraftLine[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [supplierId, setSupplierId] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [detail, setDetail] = useState<SupplyOrder | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQ(search.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(t)
  }, [search])

  const loadSuggestions = useEffectEvent(async () => {
    setSugLoading(true)
    setSugError('')
    try {
      const data = await api.supplySuggestions({
        days,
        cover_days: coverDays,
        low_only: lowOnly || undefined,
      })
      setSuggestions(data.items)
      setSelected({})
    } catch (err) {
      setSugError(err instanceof Error ? err.message : 'Takliflar yuklanmadi')
    } finally {
      setSugLoading(false)
    }
  })

  const loadOrders = useEffectEvent(async () => {
    setOrdLoading(true)
    setOrdError('')
    try {
      const data = await api.listSupplyOrders({
        page,
        page_size: pageSize,
        status: statusFilter || undefined,
        q: debouncedQ || undefined,
      })
      setOrders(data.items)
      setTotal(data.total)
      setPages(data.pages)
      setPage(data.page)
    } catch (err) {
      setOrdError(err instanceof Error ? err.message : 'Buyurtmalar yuklanmadi')
    } finally {
      setOrdLoading(false)
    }
  })

  useEffect(() => {
    if (!allowed) return
    if (tab === 'suggestions') void loadSuggestions()
  }, [allowed, tab, days, coverDays, lowOnly])

  useEffect(() => {
    if (!allowed) return
    if (tab === 'orders') void loadOrders()
  }, [allowed, tab, page, pageSize, statusFilter, debouncedQ])

  const toggleAll = (on: boolean) => {
    if (!on) {
      setSelected({})
      return
    }
    const next: Record<number, boolean> = {}
    for (const s of suggestions) next[s.stock_item_id] = true
    setSelected(next)
  }

  const openCreateFromSelected = () => {
    const lines = suggestions
      .filter((s) => selected[s.stock_item_id])
      .map((s) => ({
        key: String(s.stock_item_id),
        stock_item_id: s.stock_item_id,
        product_id: s.product_id,
        product_name: s.product_name,
        qty: String(num(s.suggested_qty) || 1),
        buy_price: s.buy_price != null ? String(num(s.buy_price)) : '',
      }))
    if (lines.length === 0) {
      setSugError('Kamida 1 ta mahsulot tanlang')
      return
    }
    setDraftLines(lines)
    setSupplierId('')
    setNote('')
    setFormError('')
    setCreateOpen(true)
    void api
      .listSuppliers({ page: 1, page_size: 100, active_only: true })
      .then((d) => setSuppliers(d.items))
      .catch(() => setSuppliers([]))
  }

  const submitCreate = async () => {
    if (draftLines.length === 0) {
      setFormError('Qatorlar bo‘sh')
      return
    }
    for (const l of draftLines) {
      if (num(l.qty) <= 0) {
        setFormError(`«${l.product_name}» miqdori noto‘g‘ri`)
        return
      }
    }
    setSaving(true)
    setFormError('')
    try {
      await api.createSupplyOrder({
        supplier_id: supplierId ? Number(supplierId) : null,
        note: note.trim() || null,
        lines: draftLines.map((l) => ({
          stock_item_id: l.stock_item_id,
          product_id: l.product_id,
          product_name: l.product_name,
          qty: num(l.qty),
          buy_price: l.buy_price.trim() === '' ? null : num(l.buy_price),
        })),
      })
      setCreateOpen(false)
      setTab('orders')
      setPage(1)
      await loadOrders()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const openDetail = async (id: number) => {
    setActionError('')
    try {
      const d = await api.getSupplyOrder(id)
      setDetail(d)
    } catch (err) {
      setOrdError(err instanceof Error ? err.message : 'Buyurtma ochilmadi')
    }
  }

  const runAction = async (kind: 'submit' | 'receive' | 'cancel') => {
    if (!detail) return
    setActionBusy(true)
    setActionError('')
    try {
      let updated: SupplyOrder
      if (kind === 'submit') updated = await api.submitSupplyOrder(detail.id)
      else if (kind === 'receive') updated = await api.receiveSupplyOrder(detail.id)
      else updated = await api.cancelSupplyOrder(detail.id)
      setDetail(updated)
      await loadOrders()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Amal bajarilmadi')
    } finally {
      setActionBusy(false)
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  const selectedCount = Object.values(selected).filter(Boolean).length

  return (
    <PageShell
      title="Ta’minot va buyurtmalar"
      description="Ombor qoldig‘i va savdo asosida buyurtma rejalashtirish."
      actions={
        <div className="flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('suggestions')}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              tab === 'suggestions'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Takliflar
          </button>
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              tab === 'orders'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Buyurtmalar
          </button>
        </div>
      }
    >
      {tab === 'suggestions' ? (
        <Box
          title="Buyurtma takliflari"
          actions={
            <Button onClick={openCreateFromSelected} disabled={selectedCount === 0}>
              <ShoppingCart size={16} />
              Buyurtma ({selectedCount})
            </Button>
          }
        >
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <Input
              label="Savdo oynasi (kun)"
              type="number"
              min={1}
              max={90}
              value={String(days)}
              onChange={(e) => setDays(Math.min(90, Math.max(1, Number(e.target.value) || 14)))}
              className="w-28"
            />
            <Input
              label="Zaxira kunlari"
              type="number"
              min={1}
              max={90}
              value={String(coverDays)}
              onChange={(e) =>
                setCoverDays(Math.min(90, Math.max(1, Number(e.target.value) || 14)))
              }
              className="w-28"
            />
            <label className="mb-1 flex cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={lowOnly}
                onChange={(e) => setLowOnly(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Faqat past qoldiq
            </label>
            <Button variant="secondary" onClick={() => void loadSuggestions()} disabled={sugLoading}>
              Yangilash
            </Button>
          </div>

          {sugError ? (
            <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{sugError}</p>
          ) : null}

          {sugLoading ? (
            <p className="text-sm text-slate-500">Yuklanmoqda...</p>
          ) : suggestions.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-slate-500">
              <ClipboardList size={28} className="text-slate-300" />
              <p className="text-sm">Hozircha taklif yo‘q</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs tracking-wide text-slate-500 uppercase">
                    <th className="px-2 py-2">
                      <input
                        type="checkbox"
                        checked={
                          suggestions.length > 0 &&
                          suggestions.every((s) => selected[s.stock_item_id])
                        }
                        onChange={(e) => toggleAll(e.target.checked)}
                        className="rounded border-slate-300 text-emerald-600"
                      />
                    </th>
                    <th className="px-2 py-2 font-medium">Mahsulot</th>
                    <th className="px-2 py-2 font-medium">Qoldiq</th>
                    <th className="px-2 py-2 font-medium">Min</th>
                    <th className="px-2 py-2 font-medium">Sotilgan</th>
                    <th className="px-2 py-2 font-medium">Taklif</th>
                    <th className="px-2 py-2 font-medium">Sabab</th>
                  </tr>
                </thead>
                <tbody>
                  {suggestions.map((s) => (
                    <tr
                      key={s.stock_item_id}
                      className="border-b border-slate-50 hover:bg-slate-50/80"
                    >
                      <td className="px-2 py-2.5">
                        <input
                          type="checkbox"
                          checked={!!selected[s.stock_item_id]}
                          onChange={(e) =>
                            setSelected((prev) => ({
                              ...prev,
                              [s.stock_item_id]: e.target.checked,
                            }))
                          }
                          className="rounded border-slate-300 text-emerald-600"
                        />
                      </td>
                      <td className="px-2 py-2.5">
                        <p className="font-medium text-slate-800">{s.product_name}</p>
                        {s.product_barcode ? (
                          <p className="text-xs text-slate-400">{s.product_barcode}</p>
                        ) : null}
                      </td>
                      <td className="px-2 py-2.5 text-slate-700">{num(s.qty)}</td>
                      <td className="px-2 py-2.5 text-slate-600">{num(s.min_qty)}</td>
                      <td className="px-2 py-2.5 text-slate-600">{num(s.sold_qty)}</td>
                      <td className="px-2 py-2.5 font-medium text-emerald-700">
                        {num(s.suggested_qty)}
                      </td>
                      <td className="px-2 py-2.5">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                          {REASON_LABEL[s.reason] ?? s.reason}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Box>
      ) : (
        <Box title="Buyurtmalar">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <label className="relative min-w-0 sm:min-w-[14rem] flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ta’minotchi yoki izoh..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3 pl-9 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(1)
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
            >
              <option value="">Barcha holat</option>
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {ordError ? (
            <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{ordError}</p>
          ) : null}

          {ordLoading ? (
            <p className="text-sm text-slate-500">Yuklanmoqda...</p>
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-slate-500">
              <PackagePlus size={28} className="text-slate-300" />
              <p className="text-sm">Buyurtma yo‘q — takliflardan yarating</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs tracking-wide text-slate-500 uppercase">
                    <th className="px-2 py-2 font-medium">#</th>
                    <th className="px-2 py-2 font-medium">Ta’minotchi</th>
                    <th className="px-2 py-2 font-medium">Holat</th>
                    <th className="px-2 py-2 font-medium">Qator</th>
                    <th className="px-2 py-2 font-medium">Summa</th>
                    <th className="px-2 py-2 font-medium">Sana</th>
                    <th className="px-2 py-2 text-right font-medium">Amallar</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr
                      key={o.id}
                      className="cursor-pointer border-b border-slate-50 hover:bg-slate-50/80"
                      onClick={() => void openDetail(o.id)}
                    >
                      <td className="px-2 py-2.5 font-medium text-slate-800">{o.id}</td>
                      <td className="px-2 py-2.5 text-slate-700">
                        {o.supplier_name || '—'}
                      </td>
                      <td className="px-2 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                            o.status === 'received'
                              ? 'bg-emerald-50 text-emerald-700'
                              : o.status === 'ordered'
                                ? 'bg-sky-50 text-sky-700'
                                : o.status === 'cancelled'
                                  ? 'bg-slate-100 text-slate-500'
                                  : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {STATUS_LABEL[o.status] ?? o.status}
                        </span>
                      </td>
                      <td className="px-2 py-2.5 text-slate-600">{o.lines_count}</td>
                      <td className="px-2 py-2.5 text-slate-700">
                        {money(num(o.lines_total))}
                      </td>
                      <td className="px-2 py-2.5 text-slate-500">
                        {new Date(o.created_at).toLocaleString('uz-UZ')}</td><td className="px-2 py-2.5 text-right" onClick={(e) => e.stopPropagation()}><Button type="button" variant="secondary" className="!px-2.5 !py-2" title="Ko‘rish" aria-label="Ko‘rish" onClick={() => void openDetail(o.id)}><Eye size={15} /></Button>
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
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n)
              setPage(1)
            }}
          />
        </Box>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yangi buyurtma"
        description="Qoralama sifatida saqlanadi — keyin yuborasiz"
      >
        <div className="max-h-[70vh] space-y-3 overflow-y-auto pr-1">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Yetkazib beruvchi</span>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            >
              <option value="">— Keyinroq —</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <Input label="Izoh" value={note} onChange={(e) => setNote(e.target.value)} />

          <ul className="space-y-2">
            {draftLines.map((l) => (
              <li key={l.key} className="rounded-xl border border-slate-200 p-3">
                <p className="mb-2 text-sm font-medium text-slate-800">{l.product_name}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    label="Miqdor"
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={l.qty}
                    onChange={(e) =>
                      setDraftLines((prev) =>
                        prev.map((x) => (x.key === l.key ? { ...x, qty: e.target.value } : x)),
                      )
                    }
                  />
                  <Input
                    label="Kirim narxi"
                    type="number"
                    min="0"
                    value={l.buy_price}
                    onChange={(e) =>
                      setDraftLines((prev) =>
                        prev.map((x) =>
                          x.key === l.key ? { ...x, buy_price: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </div>
              </li>
            ))}
          </ul>

          {formError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={saving}
            >
              Bekor
            </Button>
            <Button type="button" onClick={() => void submitCreate()} disabled={saving}>
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `Buyurtma #${detail.id}` : 'Buyurtma'}
        description={
          detail
            ? `${STATUS_LABEL[detail.status] ?? detail.status}${
                detail.supplier_name ? ` · ${detail.supplier_name}` : ''
              }`
            : undefined
        }
      >
        {detail ? (
          <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            {detail.note ? (
              <p className="text-sm text-slate-600">Izoh: {detail.note}</p>
            ) : null}
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {detail.lines.map((l) => (
                <li
                  key={l.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                >
                  <span className="min-w-0 flex-1 truncate text-slate-800">{l.product_name}</span>
                  <span className="text-slate-600">{num(l.qty)}</span>
                  <span className="w-24 text-right text-slate-500">
                    {l.buy_price != null ? money(num(l.buy_price)) : '—'}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-right text-sm font-medium text-slate-800">
              Jami: {money(num(detail.lines_total))}
            </p>

            {actionError ? (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {actionError}
              </p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2">
              {detail.status === 'draft' || detail.status === 'ordered' ? (
                <Button
                  variant="secondary"
                  disabled={actionBusy}
                  onClick={() => void runAction('cancel')}
                >
                  <X size={16} />
                  Bekor qilish
                </Button>
              ) : null}
              {detail.status === 'draft' ? (
                <Button disabled={actionBusy} onClick={() => void runAction('submit')}>
                  <Send size={16} />
                  Yuborish
                </Button>
              ) : null}
              {detail.status === 'ordered' ? (
                <Button disabled={actionBusy} onClick={() => void runAction('receive')}>
                  <Check size={16} />
                  Qabul qilish (kirim)
                </Button>
              ) : null}
              {detail.receipt_id ? (
                <p className="w-full text-right text-xs text-slate-500">
                  Kirim hujjati #{detail.receipt_id}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>
    </PageShell>
  )
}
