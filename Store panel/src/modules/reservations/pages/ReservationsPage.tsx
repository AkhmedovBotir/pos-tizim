import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import {
  Bike,
  Bookmark,
  Check,
  Plus,
  Printer,
  Search,
  Settings2,
  Trash2,
  X,
} from 'lucide-react'
import {
  api,
  type Customer,
  type Reservation,
  type ReservationSettings,
  type StockItem,
  type Supplier,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { PhoneInput } from '@/shared/ui/PhoneInput'
import { Pagination } from '@/shared/ui/Pagination'
import { Modal } from '@/shared/ui/Modal'
import { AssignCourierModal } from '../components/AssignCourierModal'
import { MarketSettingsPanel } from '@/modules/market/components/MarketSettingsPanel'
import { printReceipt } from '@/modules/ereceipt/lib/receiptPrinter'

const MODULE_ID = '26'
const ERECEIPT_MODULE = '15'

function snackTime() {
  return new Date().toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

const STATUS_LABEL: Record<string, string> = {
  draft: 'Qoralama',
  held: 'Bronlangan',
  fulfilled: 'Yakunlangan',
  cancelled: 'Bekor',
  expired: 'Muddati o‘tgan',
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
  product_barcode: string | null
  qty: string
  unit_price: string
  max_qty: number
}

export function ReservationsPage() {
  const { t } = useTranslation(['pages', 'common'])
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)
  const canEreceipt = hasModule(ERECEIPT_MODULE)

  const [items, setItems] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [heldCount, setHeldCount] = useState(0)
  const [draftCount, setDraftCount] = useState(0)
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')

  const [settings, setSettings] = useState<ReservationSettings | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsForm, setSettingsForm] = useState({
    is_active: true,
    default_hold_hours: '48',
    deposit_percent: '0',
    require_customer: true,
    require_deposit: false,
    auto_hold_stock: true,
  })
  const [savingSettings, setSavingSettings] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [productQ, setProductQ] = useState('')
  const [productResults, setProductResults] = useState<StockItem[]>([])
  const [draftLines, setDraftLines] = useState<DraftLine[]>([])
  const [customerQ, setCustomerQ] = useState('')
  const [customerResults, setCustomerResults] = useState<Customer[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [guestName, setGuestName] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [depositAmount, setDepositAmount] = useState('')
  const [depositMethod, setDepositMethod] = useState<'cash' | 'card' | 'mixed'>('cash')
  const [note, setNote] = useState('')
  const [confirmOnCreate, setConfirmOnCreate] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [detail, setDetail] = useState<Reservation | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [fulfillMethod, setFulfillMethod] = useState<'cash' | 'card' | 'mixed'>('cash')
  const [fulfillCash, setFulfillCash] = useState('')
  const [fulfillCard, setFulfillCard] = useState('')
  const [fulfillSupplierId, setFulfillSupplierId] = useState<string>('')
  const [suppliersList, setSuppliersList] = useState<Supplier[]>([])
  const [assignCourierItem, setAssignCourierItem] = useState<Reservation | null>(null)
  const [mainTab, setMainTab] = useState<'orders' | 'market'>('orders')
  const [snackbar, setSnackbar] = useState<{
    id: number
    title: string
    detail?: string
    time: string
  } | null>(null)

  useEffect(() => {
    if (!snackbar) return
    const timer = window.setTimeout(() => setSnackbar(null), 4500)
    return () => window.clearTimeout(timer)
  }, [snackbar])

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQ(search.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(t)
  }, [search])

  const printReservationCheck = async (reservationId: number, label = 'Bron') => {
    if (!canEreceipt) {
      setSnackbar({
        id: Date.now(),
        title: `${label} #${reservationId}`,
        detail: 'Elektron chek moduli ochilmagan',
        time: snackTime(),
      })
      return
    }
    try {
      const preview = await api.getReservationReceipt(reservationId)
      const res = await printReceipt(preview)
      setSnackbar({
        id: Date.now(),
        title: `${label} #${reservationId} chop etishga yuborildi`,
        detail: res.detail || 'Printerga chop buyrug‘i uzatildi',
        time: snackTime(),
      })
    } catch (err) {
      console.warn('Chek chop etish xatosi:', err)
      setSnackbar({
        id: Date.now(),
        title: `${label} #${reservationId} chop xatosi`,
        detail: err instanceof Error ? err.message : 'Chop buyrug‘i yuborilmadi',
        time: snackTime(),
      })
    }
  }

  const loadSettings = useEffectEvent(async () => {
    try {
      const s = await api.getReservationSettings()
      setSettings(s)
    } catch {
      /* ignore */
    }
  })

  const load = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.listReservations({
        page,
        page_size: pageSize,
        status: statusFilter || undefined,
        q: debouncedQ || undefined,
      })
      setItems(data.items)
      setTotal(data.total)
      setPages(data.pages)
      setPage(data.page)
      setHeldCount(data.held_count)
      setDraftCount(data.draft_count)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    if (!allowed) return
    void loadSettings()
    void load()
    void api
      .listSuppliers({ page: 1, page_size: 100, active_only: true })
      .then((d) => setSuppliersList(d.items))
      .catch(() => setSuppliersList([]))
  }, [allowed, page, pageSize, statusFilter, debouncedQ])

  useEffect(() => {
    if (!createOpen) return
    const t = window.setTimeout(() => {
      const q = productQ.trim()
      if (!q) {
        setProductResults([])
        return
      }
      void api
        .listStock({ page: 1, page_size: 15, q })
        .then((d) => setProductResults(d.items.filter((i) => i.is_active && num(i.qty) > 0)))
        .catch(() => setProductResults([]))
    }, 250)
    return () => window.clearTimeout(t)
  }, [createOpen, productQ])

  useEffect(() => {
    if (!createOpen) return
    const t = window.setTimeout(() => {
      const q = customerQ.trim()
      if (!q) {
        setCustomerResults([])
        return
      }
      void api
        .listCustomers({ page: 1, page_size: 12, q, debt_only: false })
        .then((d) => setCustomerResults(d.items))
        .catch(() => setCustomerResults([]))
    }, 250)
    return () => window.clearTimeout(t)
  }, [createOpen, customerQ])

  const openSettings = () => {
    const s = settings
    setSettingsForm({
      is_active: s?.is_active ?? true,
      default_hold_hours: String(s?.default_hold_hours ?? 48),
      deposit_percent: String(num(s?.deposit_percent)),
      require_customer: s?.require_customer ?? true,
      require_deposit: s?.require_deposit ?? false,
      auto_hold_stock: s?.auto_hold_stock ?? true,
    })
    setFormError('')
    setSettingsOpen(true)
  }

  const saveSettings = async () => {
    setSavingSettings(true)
    setFormError('')
    try {
      const s = await api.updateReservationSettings({
        is_active: settingsForm.is_active,
        default_hold_hours: Math.min(720, Math.max(1, Number(settingsForm.default_hold_hours) || 48)),
        deposit_percent: num(settingsForm.deposit_percent),
        require_customer: settingsForm.require_customer,
        require_deposit: settingsForm.require_deposit,
        auto_hold_stock: settingsForm.auto_hold_stock,
      })
      setSettings(s)
      setSettingsOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSavingSettings(false)
    }
  }

  const openCreate = () => {
    setDraftLines([])
    setSelectedCustomer(null)
    setGuestName('')
    setGuestPhone('')
    setCustomerQ('')
    setProductQ('')
    setDepositAmount(
      settings && num(settings.deposit_percent) > 0 ? '' : '0',
    )
    setDepositMethod('cash')
    setNote('')
    setConfirmOnCreate(true)
    setFormError('')
    setCreateOpen(true)
  }

  const addProduct = (p: StockItem) => {
    if (draftLines.some((l) => l.stock_item_id === p.id)) {
      setFormError('Bu mahsulot allaqachon qo‘shilgan')
      return
    }
    setFormError('')
    setDraftLines((prev) => [
      ...prev,
      {
        key: `${p.id}-${Date.now()}`,
        stock_item_id: p.id,
        product_id: p.product_id,
        product_name: p.product_name,
        product_barcode: p.product_barcode,
        qty: '1',
        unit_price: String(num(p.sell_price)),
        max_qty: num(p.qty),
      },
    ])
    setProductQ('')
    setProductResults([])
  }

  const draftSubtotal = draftLines.reduce(
    (s, l) => s + num(l.qty) * num(l.unit_price),
    0,
  )
  const suggestedDeposit =
    settings && num(settings.deposit_percent) > 0
      ? (draftSubtotal * num(settings.deposit_percent)) / 100
      : 0

  const submitCreate = async () => {
    if (draftLines.length === 0) {
      setFormError('Kamida 1 ta mahsulot qo‘shing')
      return
    }
    if (settings?.require_customer && !selectedCustomer && !guestName.trim()) {
      setFormError('Mijoz majburiy — tanlang yoki ism kiriting')
      return
    }
    const dep =
      depositAmount.trim() === '' ? suggestedDeposit : num(depositAmount)
    if (settings?.require_deposit && dep <= 0) {
      setFormError('Zakalat majburiy')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await api.createReservation({
        customer_id: selectedCustomer?.id ?? null,
        customer_name: selectedCustomer ? null : guestName.trim() || null,
        customer_phone: selectedCustomer ? null : guestPhone.trim() || null,
        deposit_amount: dep,
        deposit_method: dep > 0 ? depositMethod : 'none',
        note: note.trim() || null,
        confirm: confirmOnCreate,
        lines: draftLines.map((l) => ({
          stock_item_id: l.stock_item_id,
          product_id: l.product_id,
          product_name: l.product_name,
          product_barcode: l.product_barcode,
          qty: num(l.qty),
          unit_price: num(l.unit_price),
        })),
      })
      setCreateOpen(false)
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const openDetail = async (id: number) => {
    setActionError('')
    try {
      const d = await api.getReservation(id)
      setDetail(d)
      setFulfillSupplierId(d.supplier_id ? String(d.supplier_id) : '')
      const rem = num(d.remaining_amount)
      setFulfillMethod('cash')
      setFulfillCash(rem > 0 ? String(rem) : '')
      setFulfillCard('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ochilmadi')
    }
  }

  const runAction = async (kind: 'confirm' | 'cancel' | 'fulfill') => {
    if (!detail) return
    setActionBusy(true)
    setActionError('')
    try {
      let updated: Reservation
      if (kind === 'confirm') {
        updated = await api.confirmReservation(detail.id)
      } else if (kind === 'cancel') {
        updated = await api.cancelReservation(detail.id)
      } else {
        const selectedSupId =
          fulfillSupplierId || (detail.supplier_id ? String(detail.supplier_id) : '')
        if (!selectedSupId) {
          setActionError(
            'Buyurtmani yakunlash uchun majburiy ravishda yetkazib beruvchi (kuryer)ni tanlang!',
          )
          setActionBusy(false)
          return
        }
        const sup = suppliersList.find((s) => String(s.id) === selectedSupId)
        const rem = num(detail.remaining_amount)
        updated = await api.fulfillReservation(detail.id, {
          payment_method: fulfillMethod,
          cash_amount:
            fulfillMethod === 'card' ? 0 : Number(fulfillCash) || (rem > 0 ? rem : 0),
          card_amount:
            fulfillMethod === 'cash' ? 0 : Number(fulfillCard) || (fulfillMethod === 'card' ? rem : 0),
          supplier_id: sup ? sup.id : Number(selectedSupId),
          supplier_name: sup ? sup.name : detail.supplier_name || 'Kuryer',
          supplier_phone: sup ? sup.phone : detail.supplier_phone,
        })
        void printReservationCheck(updated.id, 'Bron')
      }
      setDetail(updated)
      await load()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Amal bajarilmadi')
    } finally {
      setActionBusy(false)
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title={t('reservations.title', { defaultValue: 'Bron va oldindan buyurtma' })}
      description={t('reservations.description', {
        defaultValue: 'Mahsulotni bronlash, zakalat olish, muddat tugagach omborga qaytarish.',
      })}
      actions={
        mainTab === 'orders' ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={openSettings}>
              <Settings2 size={16} />
              Bron sozlamalari
            </Button>
            <Button onClick={openCreate} disabled={settings?.is_active === false}>
              <Plus size={16} />
              Yangi bron
            </Button>
          </div>
        ) : null
      }
    >
      <div className="mb-4 flex gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1">
        <button
          type="button"
          onClick={() => setMainTab('orders')}
          className={`flex-1 rounded-xl px-3 py-2 text-sm font-medium transition ${
            mainTab === 'orders'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {t('reservations.tabOrders', { defaultValue: 'Buyurtmalar' })}
        </button>
        <button
          type="button"
          onClick={() => setMainTab('market')}
          className={`flex-1 rounded-xl px-3 py-2 text-sm font-medium transition ${
            mainTab === 'market'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {t('reservations.tabMarket', { defaultValue: 'Market' })}
        </button>
      </div>

      {mainTab === 'market' ? <MarketSettingsPanel /> : null}

      {mainTab === 'orders' && settings?.is_active === false ? (
        <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Bron dasturi sozlamalarda o‘chirilgan. Yoqing yoki sozlang.
        </p>
      ) : null}

      {mainTab === 'orders' ? (
      <>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">Faol bronlar</p>
          <p className="mt-1 text-xl font-semibold text-sky-700">{heldCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">Qoralamalar</p>
          <p className="mt-1 text-xl font-semibold text-amber-700">{draftCount}</p>
        </div>
      </div>

      <Box title="Ro‘yxat">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="relative min-w-0 sm:min-w-[14rem] flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Mijoz, telefon, izoh..."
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

        {error ? (
          <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        {loading ? (
          <p className="text-sm text-slate-500">{t('common:loading')}</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-slate-500">
            <Bookmark size={28} className="text-slate-300" />
            <p className="text-sm">Bron yo‘q</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs tracking-wide text-slate-500 uppercase">
                  <th className="px-2 py-2 font-medium">#</th>
                  <th className="px-2 py-2 font-medium">Mijoz</th>
                  <th className="px-2 py-2 font-medium">Manba</th>
                  <th className="px-2 py-2 font-medium">Kuryer / Yetkazuvchi</th>
                  <th className="px-2 py-2 font-medium">Holat</th>
                  <th className="px-2 py-2 font-medium">Summa</th>
                  <th className="px-2 py-2 font-medium">Zakalat</th>
                  <th className="px-2 py-2 font-medium">Muddat</th>
                  <th className="px-2 py-2 text-right font-medium">Amallar</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr
                    key={r.id}
                    className="cursor-pointer border-b border-slate-50 hover:bg-slate-50/80"
                    onClick={() => void openDetail(r.id)}
                  >
                    <td className="px-2 py-2.5 font-medium text-slate-800">{r.id}</td>
                    <td className="px-2 py-2.5">
                      <p className="font-medium text-slate-800">{r.customer_name || '—'}</p>
                      {r.customer_phone ? (
                        <p className="text-xs text-slate-500">{r.customer_phone}</p>
                      ) : null}
                    </td>
                    <td className="px-2 py-2.5">
                      {r.created_by_actor === 'market' ? (
                        <span className="inline-flex rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800">
                          Market
                        </span>
                      ) : r.created_by_actor === 'telegram' ? (
                        <span className="inline-flex rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-800">
                          Telegram
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {r.created_by_name || 'Do‘kon'}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2.5" onClick={(e) => e.stopPropagation()}>
                      {r.supplier_name ? (
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800 border border-sky-100">
                            <Bike size={13} className="text-sky-600" />
                            {r.supplier_name}
                          </span>
                          <button
                            type="button"
                            onClick={() => setAssignCourierItem(r)}
                            title="Kuryerni almashtirish"
                            className="text-[11px] text-slate-400 hover:text-slate-600 hover:underline"
                          >
                            o‘zgartirish
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAssignCourierItem(r)}
                          className="inline-flex items-center gap-1 rounded-md border border-dashed border-amber-300 bg-amber-50/80 px-2 py-0.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                        >
                          <Bike size={13} />
                          + Kuryerga berish
                        </button>
                      )}
                    </td>
                    <td className="px-2 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          r.status === 'held'
                            ? 'bg-sky-50 text-sky-700'
                            : r.status === 'fulfilled'
                              ? 'bg-emerald-50 text-emerald-700'
                              : r.status === 'draft'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {STATUS_LABEL[r.status] ?? r.status}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-slate-700">{money(num(r.subtotal))}</td>
                    <td className="px-2 py-2.5 text-slate-600">{money(num(r.deposit_amount))}</td>
                    <td className="px-2 py-2.5 text-slate-500">
                      {r.hold_until
                        ? new Date(r.hold_until).toLocaleString('uz-UZ')
                        : '—'}
                    </td>
                    <td
                      className="px-2 py-2.5 text-right space-x-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        type="button"
                        variant="secondary"
                        className="!px-2.5 !py-1 text-xs inline-flex items-center gap-1"
                        title="Tafsilotlar"
                        onClick={() => void openDetail(r.id)}
                      >
                        Tafsilot
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        className="!px-2.5 !py-1 text-xs inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                        title="Elektron chekni chop etish"
                        aria-label="Chek"
                        onClick={() => void printReservationCheck(r.id, 'Bron')}
                      >
                        <Printer size={14} />
                        Chek
                      </Button>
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
      </>
      ) : null}

      {/* Sozlamalar */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Bron sozlamalari"
        description="Do‘kon ichida bron qoidalari"
      >
        <div className="space-y-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settingsForm.is_active}
              onChange={(e) =>
                setSettingsForm((f) => ({ ...f, is_active: e.target.checked }))
              }
              className="rounded border-slate-300 text-emerald-600"
            />
            Modul faol
          </label>
          <Input
            label="Standart bron muddati (soat)"
            type="number"
            min={1}
            max={720}
            value={settingsForm.default_hold_hours}
            onChange={(e) =>
              setSettingsForm((f) => ({ ...f, default_hold_hours: e.target.value }))
            }
          />
          <Input
            label="Zakalat foizi (%)"
            type="number"
            min={0}
            max={100}
            value={settingsForm.deposit_percent}
            onChange={(e) =>
              setSettingsForm((f) => ({ ...f, deposit_percent: e.target.value }))
            }
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settingsForm.require_customer}
              onChange={(e) =>
                setSettingsForm((f) => ({ ...f, require_customer: e.target.checked }))
              }
              className="rounded border-slate-300 text-emerald-600"
            />
            Mijoz majburiy
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settingsForm.require_deposit}
              onChange={(e) =>
                setSettingsForm((f) => ({ ...f, require_deposit: e.target.checked }))
              }
              className="rounded border-slate-300 text-emerald-600"
            />
            Zakalat majburiy
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settingsForm.auto_hold_stock}
              onChange={(e) =>
                setSettingsForm((f) => ({ ...f, auto_hold_stock: e.target.checked }))
              }
              className="rounded border-slate-300 text-emerald-600"
            />
            Tasdiqlashda ombordan ushlab turish
          </label>
          {formError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSettingsOpen(false)} disabled={savingSettings}>
              Bekor
            </Button>
            <Button onClick={() => void saveSettings()} disabled={savingSettings}>
              {savingSettings ? '...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Yangi bron */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yangi bron"
        description="Mahsulot tanlang, zakalat va mijozni kiriting"
      >
        <div className="max-h-[70vh] space-y-3 overflow-y-auto pr-1">
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <p className="text-sm font-medium text-slate-800">Mijoz</p>
            {selectedCustomer ? (
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <span>
                  {selectedCustomer.name}
                  {selectedCustomer.phone ? ` · ${selectedCustomer.phone}` : ''}
                </span>
                <button type="button" onClick={() => setSelectedCustomer(null)}>
                  <X size={14} />
                </button>
              </div>
            ) : (
              <>
                <Input
                  label="Qidirish"
                  value={customerQ}
                  onChange={(e) => setCustomerQ(e.target.value)}
                  placeholder="Ism yoki telefon"
                />
                {customerResults.length > 0 ? (
                  <ul className="max-h-28 overflow-y-auto rounded-lg border border-slate-100">
                    {customerResults.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
                          onClick={() => {
                            setSelectedCustomer(c)
                            setCustomerResults([])
                            setCustomerQ('')
                          }}
                        >
                          {c.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    label="Yoki ism"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                  />
                  <PhoneInput
                    label="Telefon"
                    value={guestPhone}
                    onChange={setGuestPhone}
                  />
                </div>
              </>
            )}
          </div>

          <Input
            label="Mahsulot qidirish"
            value={productQ}
            onChange={(e) => setProductQ(e.target.value)}
            placeholder="Nom yoki shtrix..."
          />
          {productResults.length > 0 ? (
            <ul className="max-h-28 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
              {productResults.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => addProduct(p)}
                    className="flex w-full items-start justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50"
                  >
                    <span className="min-w-0 flex-1 whitespace-normal break-words">
                      {p.product_name}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {num(p.qty)} · {money(num(p.sell_price))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {draftLines.map((l) => (
            <div key={l.key} className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 whitespace-normal break-words text-sm font-medium">
                  {l.product_name}
                </p>
                <button
                  type="button"
                  className="text-rose-600"
                  onClick={() => setDraftLines((prev) => prev.filter((x) => x.key !== l.key))}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  label={`Miqdor (max ${l.max_qty})`}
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
                  label="Narx"
                  type="number"
                  min="0"
                  value={l.unit_price}
                  onChange={(e) =>
                    setDraftLines((prev) =>
                      prev.map((x) =>
                        x.key === l.key ? { ...x, unit_price: e.target.value } : x,
                      ),
                    )
                  }
                />
              </div>
            </div>
          ))}

          <p className="text-sm font-medium text-slate-800">
            Jami: {money(draftSubtotal)} so‘m
          </p>

          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              label={
                suggestedDeposit > 0
                  ? `Zakalat (tavsiya ${money(suggestedDeposit)})`
                  : 'Zakalat'
              }
              type="number"
              min="0"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              placeholder={suggestedDeposit > 0 ? String(suggestedDeposit) : '0'}
            />
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Zakalat usuli</span>
              <select
                value={depositMethod}
                onChange={(e) =>
                  setDepositMethod(e.target.value as 'cash' | 'card' | 'mixed')
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              >
                <option value="cash">Naqd</option>
                <option value="card">Karta</option>
                <option value="mixed">Aralash</option>
              </select>
            </label>
          </div>
          <Input label="Izoh" value={note} onChange={(e) => setNote(e.target.value)} />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={confirmOnCreate}
              onChange={(e) => setConfirmOnCreate(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            Darhol tasdiqlash (ombordan ushlash)
          </label>

          {formError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={saving}>
              Bekor
            </Button>
            <Button onClick={() => void submitCreate()} disabled={saving}>
              {saving ? '...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Tafsilot */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `Bron #${detail.id}` : 'Bron'}
        description={
          detail
            ? `${STATUS_LABEL[detail.status] ?? detail.status}${
                detail.customer_name ? ` · ${detail.customer_name}` : ''
              }`
            : undefined
        }
      >
        {detail ? (
          <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-xs text-slate-500">Jami</p>
                <p className="font-medium">{money(num(detail.subtotal))}</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-xs text-slate-500">Qoldiq to‘lov</p>
                <p className="font-medium text-emerald-700">
                  {money(num(detail.remaining_amount))}
                </p>
              </div>
            </div>
            {detail.hold_until ? (
              <p className="text-xs text-slate-500">
                Muddat: {new Date(detail.hold_until).toLocaleString('uz-UZ')}
                {detail.stock_held ? ' · omborda ushlangan' : ''}
              </p>
            ) : null}

            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
              {detail.lines.map((l) => (
                <li
                  key={l.id}
                  className="flex flex-col gap-1 px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
                >
                  <span className="min-w-0 flex-1 whitespace-normal break-words text-slate-800">
                    {l.product_name}
                  </span>
                  <span className="shrink-0 text-slate-600 tabular-nums">
                    ×{num(l.qty)} · {money(num(l.line_total))}
                  </span>
                </li>
              ))}
            </ul>

            {detail.status === 'held' ? (
              <div className="space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-emerald-900">Yakunlash (sotish)</p>
                  <span className="text-[11px] text-slate-500">Avtomatik chek chop etiladi</span>
                </div>

                {/* Yetkazib beruvchi / kuryer (majburiy) */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-800 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Bike size={14} className="text-emerald-700" />
                      Yetkazib beruvchi (kuryer) <span className="text-rose-500">* Majburiy</span>
                    </span>
                    {fulfillSupplierId ? (
                      <span className="text-[11px] text-emerald-700 font-medium">✓ Tanlandi</span>
                    ) : (
                      <span className="text-[11px] text-rose-500 font-medium">Tanlanishi shart</span>
                    )}
                  </label>
                  <select
                    value={fulfillSupplierId}
                    onChange={(e) => setFulfillSupplierId(e.target.value)}
                    className={`w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none transition ${
                      !fulfillSupplierId
                        ? 'border-amber-400 bg-amber-50/40 focus:border-amber-500 ring-1 ring-amber-300'
                        : 'border-slate-300 focus:border-emerald-500'
                    }`}
                  >
                    <option value="">— Yetkazuvchi / kuryerni tanlang —</option>
                    {suppliersList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} {s.phone ? `(${s.phone})` : ''}
                      </option>
                    ))}
                  </select>
                  {!fulfillSupplierId ? (
                    <p className="text-[11px] text-amber-700">
                      Buyurtmani yakunlash uchun kuryer tanlanishi majburiy.
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {(['cash', 'card', 'mixed'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFulfillMethod(m)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                        fulfillMethod === m
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-slate-600 ring-1 ring-slate-200'
                      }`}
                    >
                      {m === 'cash' ? 'Naqd' : m === 'card' ? 'Karta' : 'Aralash'}
                    </button>
                  ))}
                </div>
                {fulfillMethod !== 'card' ? (
                  <Input
                    label="Naqd"
                    type="number"
                    min={0}
                    value={fulfillCash}
                    onChange={(e) => setFulfillCash(e.target.value)}
                  />
                ) : null}
                {fulfillMethod !== 'cash' ? (
                  <Input
                    label="Karta"
                    type="number"
                    min={0}
                    value={fulfillCard}
                    onChange={(e) => setFulfillCard(e.target.value)}
                  />
                ) : null}
              </div>
            ) : null}

            {detail.sale_id ? (
              <p className="text-xs text-slate-500">Savdo #{detail.sale_id}</p>
            ) : null}

            {actionError ? (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {actionError}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                className="inline-flex items-center gap-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                onClick={() => void printReservationCheck(detail.id, 'Bron')}
              >
                <Printer size={15} />
                Elektron chek
              </Button>

              <div className="flex flex-wrap gap-2">
                {detail.status === 'draft' || detail.status === 'held' ? (
                  <Button
                    variant="secondary"
                    disabled={actionBusy}
                    onClick={() => void runAction('cancel')}
                  >
                    <X size={16} />
                    Bekor
                  </Button>
                ) : null}
                {detail.status === 'draft' ? (
                  <Button disabled={actionBusy} onClick={() => void runAction('confirm')}>
                    <Bookmark size={16} />
                    Tasdiqlash
                  </Button>
                ) : null}
                {detail.status === 'held' ? (
                  <Button
                    disabled={actionBusy || !fulfillSupplierId}
                    onClick={() => void runAction('fulfill')}
                    title={!fulfillSupplierId ? 'Kuryer tanlanishi majburiy' : 'Yakunlash va chek chiqarish'}
                  >
                    <Check size={16} />
                    Yakunlash (Chek bilan)
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Kuryerga berish modali */}
      <AssignCourierModal
        reservation={assignCourierItem}
        open={Boolean(assignCourierItem)}
        onClose={() => setAssignCourierItem(null)}
        onAssigned={(upd) => {
          setItems((prev) => prev.map((x) => (x.id === upd.id ? upd : x)))
          if (detail?.id === upd.id) {
            setDetail(upd)
            setFulfillSupplierId(upd.supplier_id ? String(upd.supplier_id) : '')
          }
        }}
      />

      {snackbar ? (
        <aside
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-2xl border border-emerald-200 bg-white p-3.5 shadow-2xl shadow-emerald-950/15 animate-in fade-in slide-in-from-bottom-5 duration-200"
        >
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
            <Printer size={18} />
          </div>
          <div className="min-w-0 flex-1 leading-snug">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-900">{snackbar.title}</p>
              <span className="text-[10px] font-medium text-slate-400">{snackbar.time}</span>
            </div>
            {snackbar.detail ? (
              <p className="mt-0.5 truncate text-xs text-slate-500">{snackbar.detail}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setSnackbar(null)}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label={t('common:close', { defaultValue: 'Yopish' })}
          >
            <X size={14} />
          </button>
        </aside>
      ) : null}
    </PageShell>
  )
}
