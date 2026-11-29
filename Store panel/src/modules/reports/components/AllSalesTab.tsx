import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import {
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  History,
  Search,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react'
import {
  api,
  type StoreBranch,
  type Sale,
  type SaleListParams,
} from '@/shared/lib/api'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { ExcelExportButton } from '@/shared/ui/ExcelExportButton'
import { SaleReceiptModal } from '@/modules/ereceipt/components/SaleReceiptModal'
import { ExportModal } from './ExportModal'

function money(n: number | string | null | undefined) {
  const num = Number(n ?? 0)
  return num.toLocaleString('uz-UZ', { maximumFractionDigits: 0 })
}

function formatDate(dtStr: string) {
  try {
    const d = new Date(dtStr)
    return d.toLocaleString('uz-UZ', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return dtStr
  }
}

function toInputDate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function presetRange(key: 'all' | 'today' | 'yesterday' | '7d' | '30d' | 'month'): {
  from: string
  to: string
} {
  const now = new Date()
  if (key === 'all') {
    return { from: '', to: '' }
  }
  if (key === 'today') {
    return { from: toInputDate(now), to: toInputDate(now) }
  }
  if (key === 'yesterday') {
    const yest = new Date()
    yest.setDate(yest.getDate() - 1)
    return { from: toInputDate(yest), to: toInputDate(yest) }
  }
  if (key === '7d') {
    const from = new Date()
    from.setDate(from.getDate() - 6)
    return { from: toInputDate(from), to: toInputDate(now) }
  }
  if (key === '30d') {
    const from = new Date()
    from.setDate(from.getDate() - 29)
    return { from: toInputDate(from), to: toInputDate(now) }
  }
  // month
  const from = new Date(now.getFullYear(), now.getMonth(), 1)
  return { from: toInputDate(from), to: toInputDate(now) }
}

const PAYMENT_METHOD_OPTIONS = [
  { value: '', label: 'Barcha to‘lov usullari' },
  { value: 'cash', label: '💵 Faqat Naqd' },
  { value: 'card', label: '💳 Faqat Karta' },
  { value: 'credit', label: '⏳ Faqat Nasiya' },
  { value: 'mixed', label: '🔀 Aralash to‘lov' },
]

const STATUS_OPTIONS = [
  { value: '', label: 'Barcha holatlar' },
  { value: 'completed', label: '✓ Bajarilgan' },
  { value: 'returned', label: '↩ Qaytarilgan' },
  { value: 'partially_returned', label: '↩ Qisman qaytgan' },
  { value: 'cancelled', label: '✕ Bekor qilingan' },
]

const ORDER_BY_OPTIONS = [
  { value: 'date_desc', label: 'Sana bo‘yicha (yangi savdolar birinchi)' },
  { value: 'date_asc', label: 'Sana bo‘yicha (eski savdolar birinchi)' },
  { value: 'total_desc', label: 'Summa bo‘yicha (kattadan-kichikka)' },
  { value: 'total_asc', label: 'Summa bo‘yicha (kichikdan-kattaga)' },
]

export function AllSalesTab() {
  // Filters state
  const initial = presetRange('7d')
  const [dateFrom, setDateFrom] = useState(initial.from)
  const [dateTo, setDateTo] = useState(initial.to)
  const [preset, setPreset] = useState<'all' | 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'custom'>('7d')
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('')
  const [status, setStatus] = useState('')
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')
  const [orderBy, setOrderBy] = useState('date_desc')
  const [branchId, setBranchId] = useState<string>('')

  // Pagination state
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  // Data state
  const [sales, setSales] = useState<Sale[]>([])
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [totalAmount, setTotalAmount] = useState<string | number>(0)
  const [cashTotal, setCashTotal] = useState<string | number>(0)
  const [cardTotal, setCardTotal] = useState<string | number>(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Branches
  const [branches, setBranches] = useState<StoreBranch[]>([])

  // Modal states
  const [exportModalOpen, setExportModalOpen] = useState(false)
  const [activeReceiptSaleId, setActiveReceiptSaleId] = useState<number | null>(null)
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false)

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q)
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [q])

  // Load branches
  useEffect(() => {
    void api
      .listBranches(true)
      .then((data) => setBranches(data))
      .catch(() => {})
  }, [])

  const currentParams: SaleListParams = useMemo(
    () => ({
      page,
      page_size: pageSize,
      q: debouncedQ.trim() || undefined,
      status: status || undefined,
      payment_method: paymentMethod || undefined,
      min_amount: minAmount ? Number(minAmount) : undefined,
      max_amount: maxAmount ? Number(maxAmount) : undefined,
      order_by: orderBy,
      branch_id: branchId ? Number(branchId) : undefined,
      date_from: dateFrom ? `${dateFrom}T00:00:00` : undefined,
      date_to: dateTo ? `${dateTo}T23:59:59` : undefined,
    }),
    [
      page,
      pageSize,
      debouncedQ,
      status,
      paymentMethod,
      minAmount,
      maxAmount,
      orderBy,
      branchId,
      dateFrom,
      dateTo,
    ]
  )

  const loadSales = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.listSales(currentParams)
      setSales(res.items)
      setTotal(res.total)
      setPages(res.pages)
      setTotalAmount(res.total_amount ?? 0)
      setCashTotal(res.cash_total ?? 0)
      setCardTotal(res.card_total ?? 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Savdolar yuklanmadi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    void loadSales()
  }, [
    page,
    pageSize,
    debouncedQ,
    status,
    paymentMethod,
    minAmount,
    maxAmount,
    orderBy,
    branchId,
    dateFrom,
    dateTo,
  ])

  const applyPreset = (key: 'all' | 'today' | 'yesterday' | '7d' | '30d' | 'month') => {
    const r = presetRange(key)
    setPreset(key)
    setDateFrom(r.from)
    setDateTo(r.to)
    setPage(1)
  }

  const handleResetFilters = () => {
    applyPreset('7d')
    setQ('')
    setPaymentMethod('')
    setStatus('')
    setMinAmount('')
    setMaxAmount('')
    setOrderBy('date_desc')
    setBranchId('')
    setPage(1)
  }

  const hasActiveFilters = Boolean(
    q ||
      paymentMethod ||
      status ||
      minAmount ||
      maxAmount ||
      branchId ||
      preset !== '7d' ||
      orderBy !== 'date_desc'
  )

  const branchOptions = useMemo(
    () => [
      { value: '', label: 'Barcha filiallar' },
      ...branches.map((b) => ({ value: String(b.id), label: b.name })),
    ],
    [branches]
  )

  return (
    <div className="space-y-4">
      {/* Yuqori boshqaruv va Eksport paneli */}
      <Box className="!p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span>Barcha savdolar jurnali</span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                {total} ta savdo
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cheklar tarixi, to‘lov turlari, saralash va Excel eksport so‘rovlari markazi
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setExportModalOpen(true)}
              className="!py-2 !px-3.5 !text-xs gap-1.5 border-emerald-200 text-emerald-800 hover:bg-emerald-50 shadow-xs"
            >
              <History size={14} className="text-emerald-600" />
              <span>Eksport so‘rovlari va javoblar</span>
            </Button>

            <ExcelExportButton
              scope="filtered"
              filters={currentParams as Record<string, unknown>}
              label="Excel eksport"
              readyLabel="Excelni yuklab olish"
              variant="primary"
              className="!py-2 !px-3.5 !text-xs gap-1.5 shadow-sm font-semibold"
            />
          </div>
        </div>

        {/* Filtrlar asosiy qatori */}
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Sana presetlari */}
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ['today', 'Bugun'],
                  ['yesterday', 'Kecha'],
                  ['7d', '7 kun'],
                  ['30d', '30 kun'],
                  ['month', 'Shu oy'],
                  ['all', 'Barchasi'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(key)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    preset === key
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Dan / Gacha */}
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setPreset('custom')
                  setDateFrom(e.target.value)
                  setPage(1)
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-emerald-500"
                title="Boshlanish sanasi"
              />
              <span className="text-xs text-slate-400">—</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setPreset('custom')
                  setDateTo(e.target.value)
                  setPage(1)
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-emerald-500"
                title="Tugash sanasi"
              />
            </div>

            {/* Qidiruv */}
            <div className="relative flex-1 min-w-0 sm:min-w-[14rem]">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Chek №, kassir, mijoz, tovar..."
                className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-7 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20"
              />
              {q ? (
                <button
                  type="button"
                  onClick={() => setQ('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={13} />
                </button>
              ) : null}
            </div>

            {/* Kengaytirilgan filtrlar tugmasi */}
            <Button
              type="button"
              variant={advancedFiltersOpen || hasActiveFilters ? 'primary' : 'secondary'}
              onClick={() => setAdvancedFiltersOpen((prev) => !prev)}
              className="!py-1.5 !px-3 !h-8 !text-xs gap-1.5"
            >
              <SlidersHorizontal size={13} />
              <span>Filtrlar</span>
              {hasActiveFilters ? (
                <span className="ml-0.5 rounded-full bg-white/20 px-1.5 py-0.2 text-[10px] font-bold">
                  !
                </span>
              ) : null}
            </Button>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-rose-600 hover:text-rose-700 font-medium px-2 py-1 transition"
              >
                Tozalash
              </button>
            ) : null}
          </div>

          {/* Kengaytirilgan filtrlar paneli (ochilganda) */}
          {advancedFiltersOpen ? (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  To‘lov turi
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => {
                    setPaymentMethod(e.target.value)
                    setPage(1)
                  }}
                  className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-emerald-500"
                >
                  {PAYMENT_METHOD_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Holati
                </label>
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value)
                    setPage(1)
                  }}
                  className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-emerald-500"
                >
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Summa oralig‘i (so‘m)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    value={minAmount}
                    onChange={(e) => {
                      setMinAmount(e.target.value)
                      setPage(1)
                    }}
                    placeholder="Min"
                    className="w-1/2 h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 outline-none focus:border-emerald-500"
                  />
                  <span className="text-slate-400 text-xs">-</span>
                  <input
                    type="number"
                    value={maxAmount}
                    onChange={(e) => {
                      setMaxAmount(e.target.value)
                      setPage(1)
                    }}
                    placeholder="Max"
                    className="w-1/2 h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Saralash
                </label>
                <select
                  value={orderBy}
                  onChange={(e) => {
                    setOrderBy(e.target.value)
                    setPage(1)
                  }}
                  className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-emerald-500"
                >
                  {ORDER_BY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              {branches.length > 0 ? (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Filial
                  </label>
                  <select
                    value={branchId}
                    onChange={(e) => {
                      setBranchId(e.target.value)
                      setPage(1)
                    }}
                    className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-emerald-500"
                  >
                    {branchOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </Box>

      {/* Mini Statistika / Xulosa kartalari */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Tanlangan savdolar</span>
            <span className="rounded-md bg-slate-100 p-1 text-slate-600">
              <CheckCircle2 size={14} />
            </span>
          </div>
          <p className="mt-1.5 text-lg font-bold text-slate-900">{total} ta chek</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Filtr bo‘yicha jami savdo</p>
        </div>

        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3 shadow-xs">
          <div className="flex items-center justify-between text-emerald-800 text-xs font-medium">
            <span>Jami tushum</span>
            <span className="rounded-md bg-emerald-100 p-1 text-emerald-700">
              <Wallet size={14} />
            </span>
          </div>
          <p className="mt-1.5 text-lg font-bold text-emerald-800">
            {money(totalAmount)} so‘m
          </p>
          <p className="text-[11px] text-emerald-600/80 mt-0.5">
            O‘rtacha: {money(total ? Number(totalAmount) / total : 0)} so‘m
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Naqd to‘lov</span>
            <span className="rounded-md bg-emerald-50 p-1 text-emerald-600">
              <Banknote size={14} />
            </span>
          </div>
          <p className="mt-1.5 text-lg font-bold text-slate-800">{money(cashTotal)} so‘m</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Ulush: {totalAmount ? Math.round((Number(cashTotal) / Number(totalAmount)) * 100) : 0}%
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Karta to‘lov</span>
            <span className="rounded-md bg-teal-50 p-1 text-teal-600">
              <CreditCard size={14} />
            </span>
          </div>
          <p className="mt-1.5 text-lg font-bold text-slate-800">{money(cardTotal)} so‘m</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Ulush: {totalAmount ? Math.round((Number(cardTotal) / Number(totalAmount)) * 100) : 0}%
          </p>
        </div>
      </div>

      {/* Xatolik xabari */}
      {error ? (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
      ) : null}

      {/* Savdolar jadvali */}
      <Box className="!p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-3.5 py-3">Chek №</th>
                <th className="px-3 py-3">Sana va vaqt</th>
                <th className="px-3 py-3">Kassir / Xodim</th>
                <th className="px-3 py-3">Mijoz</th>
                <th className="px-3 py-3">Mahsulotlar</th>
                <th className="px-3 py-3">To‘lov usuli</th>
                <th className="px-3 py-3 text-right">Chegirma</th>
                <th className="px-3 py-3 text-right">Jami summa</th>
                <th className="px-3 py-3 text-center">Holati</th>
                <th className="px-3.5 py-3 text-right">Amal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && sales.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-500">
                    Savdolar ro‘yxati yuklanmoqda...
                  </td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    Ushbu parametrlar bo‘yicha hech qanday savdo topilmadi.
                  </td>
                </tr>
              ) : (
                sales.map((s) => {
                  const lineCount = s.lines?.length || 0
                  const firstItems = (s.lines || [])
                    .slice(0, 2)
                    .map((ln) => `${ln.product_name} × ${ln.qty}`)
                    .join(', ')

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-3.5 py-3 font-mono font-bold text-slate-800">
                        #{s.id}
                      </td>
                      <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                        {formatDate(s.created_at)}
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-800 whitespace-nowrap">
                        {s.sold_by_name || 'Kassir'}
                      </td>
                      <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                        {s.customer_name ? (
                          <span className="font-medium text-slate-700">{s.customer_name}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-slate-600 max-w-[14rem]">
                        <p className="truncate text-slate-700" title={firstItems}>
                          {firstItems || '—'}
                          {lineCount > 2 ? (
                            <span className="ml-1 text-[11px] text-slate-400 font-medium">
                              +{lineCount - 2} ta
                            </span>
                          ) : null}
                        </p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {s.payment_method === 'cash' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200/60">
                            Naqd
                          </span>
                        ) : s.payment_method === 'card' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 border border-teal-200/60">
                            Karta
                          </span>
                        ) : s.payment_method === 'credit' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200/60">
                            Nasiya
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-700 border border-purple-200/60">
                            Aralash
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right text-slate-500 whitespace-nowrap">
                        {Number(s.discount) > 0 ? (
                          <span className="text-rose-600 font-medium">
                            -{money(s.discount)}
                          </span>
                        ) : (
                          '0'
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-slate-900 whitespace-nowrap text-sm">
                        {money(s.total)} <span className="text-xs font-normal text-slate-400">so‘m</span>
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {s.status === 'completed' ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Bajarilgan
                          </span>
                        ) : s.status === 'cancelled' ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Bekor qilingan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                            Qaytarilgan
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setActiveReceiptSaleId(s.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-500 hover:text-emerald-700 hover:bg-emerald-50/40 transition shadow-2xs"
                        >
                          <Eye size={12} />
                          <span>Chek</span>
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Sahifalash footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 bg-white">
          <div className="flex items-center gap-2">
            <span>Har sahifada:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value))
                setPage(1)
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:border-emerald-500"
            >
              {[10, 25, 50, 100].map((s) => (
                <option key={s} value={s}>
                  {s} tadan
                </option>
              ))}
            </select>
            <span className="text-slate-400">
              (Jami {total} tadan {(page - 1) * pageSize + 1} -{' '}
              {Math.min(page * pageSize, total)})
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-200 px-2.5 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <ChevronLeft size={14} />
              <span className="hidden sm:inline ml-1">Oldingi</span>
            </button>
            <span className="px-2 font-medium text-slate-700">
              {page} / {pages || 1}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              disabled={page >= pages}
              className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-200 px-2.5 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <span className="hidden sm:inline mr-1">Keyingi</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </Box>

      {/* Chekni ko'rish modali */}
      <SaleReceiptModal
        saleId={activeReceiptSaleId}
        open={activeReceiptSaleId !== null}
        onClose={() => setActiveReceiptSaleId(null)}
      />

      {/* Excel eksport so'rovlari va javoblar markazi modali */}
      <ExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        currentFilters={currentParams}
        filteredCount={total}
      />
    </div>
  )
}
