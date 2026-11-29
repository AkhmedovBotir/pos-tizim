import { useEffect, useEffectEvent, useState } from 'react'
import { Ban, Eye, History, RotateCcw, Search } from 'lucide-react'
import { api, type Sale } from '@/shared/lib/api'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Pagination } from '@/shared/ui/Pagination'
import { Modal } from '@/shared/ui/Modal'
import { SaleReceiptModal } from '@/modules/ereceipt/components/SaleReceiptModal'
import { useTranslation } from 'react-i18next'

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })
}

function num(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  return Number.isNaN(n) ? 0 : n
}

type Props = {
  refreshKey?: number
  shiftOnlyId?: number | null
  onReturnClick?: (saleId: number) => void
  canReturn?: boolean
  canCancel?: boolean
}

export function SalesHistorySection({
  refreshKey = 0,
  shiftOnlyId = null,
  onReturnClick,
  canReturn = false,
  canCancel = false,
}: Props) {
  const { t } = useTranslation(['common', 'sales'])
  const statusLabel: Record<string, string> = {
    completed: t('sales:status.completed', { defaultValue: 'Yakunlangan' }),
    partially_returned: t('sales:status.partially_returned', {
      defaultValue: 'Qisman qaytarilgan',
    }),
    returned: t('sales:status.returned', { defaultValue: 'To‘liq qaytarilgan' }),
    cancelled: t('sales:status.cancelled', { defaultValue: 'Bekor' }),
  }
  const payLabel: Record<string, string> = {
    cash: t('sales:pay.cash', { defaultValue: 'Naqd' }),
    card: t('sales:pay.card', { defaultValue: 'Karta' }),
    mixed: t('sales:pay.mixed', { defaultValue: 'Aralash' }),
    credit: t('sales:pay.credit', { defaultValue: 'Nasiya' }),
  }

  const [items, setItems] = useState<Sale[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState('')
  const [scope, setScope] = useState<'all' | 'shift'>('all')
  const [detail, setDetail] = useState<Sale | null>(null)
  const [receiptSaleId, setReceiptSaleId] = useState<number | null>(null)
  const [cancelSale, setCancelSale] = useState<Sale | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [localRefresh, setLocalRefresh] = useState(0)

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
      const data = await api.listSales({
        page,
        page_size: pageSize,
        q: debouncedQ || undefined,
        status: status || undefined,
        shift_id: scope === 'shift' && shiftOnlyId != null ? shiftOnlyId : undefined,
      })
      setItems(data.items)
      setTotal(data.total)
      setPages(data.pages)
      setPage(data.page)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tarix yuklanmadi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    void load()
  }, [page, pageSize, debouncedQ, status, scope, shiftOnlyId, refreshKey, localRefresh])

  const openDetail = async (saleId: number) => {
    try {
      setDetail(await api.getSale(saleId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chek ochilmadi')
    }
  }

  return (
    <>
      <Box title="Savdo tarixi" actions={<History size={18} className="text-emerald-600" />}>
        <div className="mb-3 flex flex-wrap gap-2">
          <div className="relative min-w-[12rem] flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Chek #, mahsulot, kassir..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
          {shiftOnlyId != null ? (
            <select
              value={scope}
              onChange={(e) => {
                setScope(e.target.value as 'all' | 'shift')
                setPage(1)
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-emerald-500"
            >
              <option value="all">Barcha savdolar</option>
              <option value="shift">Faqat shu smena</option>
            </select>
          ) : null}
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(1)
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-emerald-500"
          >
            <option value="">Barcha holat</option>
            <option value="completed">Yakunlangan</option>
            <option value="partially_returned">Qisman qaytarilgan</option>
            <option value="returned">To‘liq qaytarilgan</option>
            <option value="cancelled">Bekor</option>
          </select>
        </div>

        {error ? (
          <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">{t('common:loading')}</p>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Savdo topilmadi</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-2 py-2 font-medium">Chek</th>
                  <th className="px-2 py-2 font-medium">Vaqt</th>
                  <th className="px-2 py-2 font-medium">Kassir</th>
                  <th className="px-2 py-2 font-medium">To‘lov</th>
                  <th className="px-2 py-2 font-medium">Holat</th>
                  <th className="px-2 py-2 text-right font-medium">Jami</th>
                  <th className="px-2 py-2 text-right font-medium">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {items.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/80">
                    <td className="px-2 py-2.5 font-medium text-slate-900">
                      <button
                        type="button"
                        className="font-semibold text-emerald-700 hover:underline"
                        onClick={() => void openDetail(sale.id)}
                        title="Tafsilotlar"
                      >
                        #{sale.id}
                      </button>
                      {sale.customer_name ? (
                        <span className="mt-0.5 block text-[11px] font-normal text-slate-500">
                          {sale.customer_name}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-2 py-2.5 text-slate-600">
                      {new Date(sale.created_at).toLocaleString('uz-UZ')}
                    </td>
                    <td className="px-2 py-2.5 text-slate-600">{sale.sold_by_name}</td>
                    <td className="px-2 py-2.5 text-slate-600">
                      {payLabel[sale.payment_method] ?? sale.payment_method}
                    </td>
                    <td className="px-2 py-2.5">
                      <span
                        className={`inline-flex rounded-lg px-2 py-0.5 text-xs font-medium ${
                          sale.status === 'cancelled'
                            ? 'bg-rose-50 text-rose-700'
                            : sale.status === 'returned'
                              ? 'bg-slate-100 text-slate-600'
                              : sale.status === 'partially_returned'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {statusLabel[sale.status] ?? sale.status}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-right font-semibold text-slate-900">
                      {money(num(sale.total))}
                      {num(sale.returned_amount) > 0 ? (
                        <span className="mt-0.5 block text-[11px] font-normal text-rose-600">
                          −{money(num(sale.returned_amount))} qaytarilgan
                        </span>
                      ) : null}
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          className="!px-2.5 !py-2"
                          title="Ko‘rish (Elektron chek)"
                          aria-label="Ko‘rish"
                          onClick={() => setReceiptSaleId(sale.id)}
                        >
                          <Eye size={15} />
                        </Button>
                        {canReturn &&
                        onReturnClick &&
                        sale.status !== 'cancelled' &&
                        sale.lines.some((l) => num(l.qty_returnable) > 0) ? (
                          <Button
                            type="button"
                            variant="secondary"
                            className="!px-2.5 !py-2"
                            title="Qaytarish"
                            aria-label="Qaytarish"
                            onClick={() => onReturnClick(sale.id)}
                          >
                            <RotateCcw size={15} />
                          </Button>
                        ) : null}
                        {canCancel &&
                        sale.status === 'completed' &&
                        !sale.lines.some((l) => num(l.qty_returned) > 0) ? (
                          <Button
                            type="button"
                            variant="danger"
                            className="!px-2.5 !py-2"
                            title="Bekor qilish"
                            aria-label="Bekor qilish"
                            onClick={() => {
                              setCancelSale(sale)
                              setCancelReason('')
                              setCancelError('')
                            }}
                          >
                            <Ban size={15} />
                          </Button>
                        ) : null}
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

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Chek #${detail.id}` : 'Chek'}
        size="lg"
      >
        {detail ? (
          <div className="space-y-3 text-sm">
            <p className="text-slate-600">
              {detail.sold_by_name} · {new Date(detail.created_at).toLocaleString('uz-UZ')} ·{' '}
              {payLabel[detail.payment_method] ?? detail.payment_method}
            </p>
            <ul className="divide-y divide-slate-100">
              {detail.lines.map((l) => (
                <li key={l.id} className="flex justify-between gap-3 py-2">
                  <span>
                    {l.product_name} × {num(l.qty)}
                    {num(l.qty_returned) > 0 ? (
                      <span className="ml-1 text-xs text-rose-600">
                        (qaytarilgan {num(l.qty_returned)})
                      </span>
                    ) : null}
                  </span>
                  <span className="font-medium">{money(num(l.line_total))}</span>
                </li>
              ))}
            </ul>
            <div className="space-y-1 border-t border-slate-100 pt-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Oraliq</span>
                <span>{money(num(detail.subtotal))}</span>
              </div>
              {num(detail.discount) > 0 ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">Chegirma</span>
                  <span>−{money(num(detail.discount))}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-base font-semibold">
                <span>Jami</span>
                <span className="text-emerald-700">{money(num(detail.total))} so‘m</span>
              </div>
            </div>

            <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setReceiptSaleId(detail.id)
                  setDetail(null)
                }}
              >
                Elektron chekni ko‘rish
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(cancelSale)}
        onClose={() => !cancelling && setCancelSale(null)}
        title={cancelSale ? `Savdoni bekor qilish #${cancelSale.id}` : 'Bekor'}
      >
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            Omborga qaytariladi, nasiya qarzi kamayadi. Bu amal audit jurnaliga yoziladi.
          </p>
          <Input
            label="Sabab"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Masalan: Noto‘g‘ri chek"
          />
          {cancelError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{cancelError}</p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={cancelling}
              onClick={() => setCancelSale(null)}
            >
              Orqaga
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={cancelling || cancelReason.trim().length < 3}
              onClick={() => {
                if (!cancelSale) return
                setCancelling(true)
                setCancelError('')
                void api
                  .cancelSale(cancelSale.id, cancelReason.trim())
                  .then(() => {
                    setCancelSale(null)
                    setLocalRefresh((n) => n + 1)
                  })
                  .catch((err: unknown) => {
                    setCancelError(err instanceof Error ? err.message : 'Bekor qilinmadi')
                  })
                  .finally(() => setCancelling(false))
              }}
            >
              {cancelling ? 'Bekor qilinmoqda...' : 'Tasdiqlash'}
            </Button>
          </div>
        </div>
      </Modal>

      <SaleReceiptModal
        saleId={receiptSaleId}
        open={Boolean(receiptSaleId)}
        onClose={() => setReceiptSaleId(null)}
      />
    </>
  )
}
