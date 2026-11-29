import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import { AlertTriangle, Package, PackagePlus, Pencil, Search, SlidersHorizontal } from 'lucide-react'
import { api, stockImageSrc, type StockItem } from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Pagination } from '@/shared/ui/Pagination'
import { AddStockModal } from '@/modules/inventory/components/AddStockModal'
import { EditStockModal } from '@/modules/inventory/components/EditStockModal'
import { AdjustStockModal } from '@/modules/inventory/components/AdjustStockModal'
import { AgentDraftsTab } from '@/modules/inventory/components/AgentDraftsTab'

const MODULE_ID = '03'

function num(value: string | number | null | undefined) {
  const n = Number(value ?? 0)
  return Number.isNaN(n) ? 0 : n
}

export function InventoryPage() {
  const { t } = useTranslation('pages')
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [items, setItems] = useState<StockItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [lowOnly, setLowOnly] = useState(false)

  const [addOpen, setAddOpen] = useState(false)
  const [editItem, setEditItem] = useState<StockItem | null>(null)
  const [adjustItem, setAdjustItem] = useState<StockItem | null>(null)
  const [tab, setTab] = useState<'stock' | 'bot'>('stock')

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
      const data = await api.listStock({
        page,
        page_size: pageSize,
        q: debouncedQ || undefined,
        low_only: lowOnly || undefined,
      })
      setItems(data.items)
      setTotal(data.total)
      setPages(data.pages)
      setPage(data.page)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    if (!allowed || tab !== 'stock') return
    void load()
  }, [allowed, page, pageSize, debouncedQ, lowOnly, tab])

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title={t('inventory.title', { defaultValue: 'Omborxona' })}
      description={t('inventory.description', {
        defaultValue: 'Bir do‘kon — bir ombor. Qoldiq, sotish narxi va tuzatish.',
      })}
      actions={
        tab === 'stock' ? (
          <Button onClick={() => setAddOpen(true)}>
            <PackagePlus size={16} />
            Mahsulot qo‘shish
          </Button>
        ) : null
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('stock')}
          className={`rounded-full px-4 py-1.5 text-sm font-medium ${
            tab === 'stock'
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Qoldiq
        </button>
        <button
          type="button"
          onClick={() => setTab('bot')}
          className={`rounded-full px-4 py-1.5 text-sm font-medium ${
            tab === 'bot'
              ? 'bg-teal-600 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Bot kirimlari
        </button>
      </div>

      {tab === 'bot' ? <AgentDraftsTab /> : null}

      {tab === 'stock' ? (
      <Box title="Qoldiq">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="relative min-w-0 sm:min-w-[16rem] flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nom, shtrix yoki MXIK..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-9 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={lowOnly}
              onChange={(e) => {
                setLowOnly(e.target.checked)
                setPage(1)
              }}
              className="h-4 w-4 rounded border-slate-300 text-amber-600"
            />
            <AlertTriangle size={14} className="text-amber-600" />
            Faqat past qoldiq
          </label>
        </div>

        {loading ? <p className="text-sm text-slate-500">{t('common:loading')}</p> : null}
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}

        {!loading && !error ? (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="w-14 px-3 py-2.5">Rasm</th>
                    <th className="px-3 py-2.5">Mahsulot</th>
                    <th className="px-3 py-2.5">Qoldiq</th>
                    <th className="px-3 py-2.5">Sotish</th>
                    <th className="px-3 py-2.5">Kirim narxi</th>
                    <th className="px-3 py-2.5">Holat</th>
                    <th className="px-3 py-2.5 text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center">
                          {item.image_url ? (
                            <img
                              src={stockImageSrc(item.image_url)}
                              alt={item.product_name}
                              className="h-full w-full object-contain p-0.5"
                              loading="lazy"
                            />
                          ) : (
                            <Package size={18} className="text-slate-300" />
                          )}
                        </div>
                      </td>
                      <td className="max-w-xs px-3 py-2.5">
                        <p className="font-medium text-slate-900">{item.product_name}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.mxik_code || '—'}
                          {item.product_barcode ? ` · ${item.product_barcode}` : ''}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={
                            item.is_low ? 'font-semibold text-amber-700' : 'text-slate-800'
                          }
                        >
                          {num(item.qty).toLocaleString('uz-UZ')}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-400">
                          min {num(item.min_qty).toLocaleString('uz-UZ')}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-800">
                        {num(item.sell_price).toLocaleString('uz-UZ')}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {item.buy_price == null
                          ? '—'
                          : num(item.buy_price).toLocaleString('uz-UZ')}
                      </td>
                      <td className="px-3 py-2.5">
                        {item.is_low ? (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                            Past
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                            OK
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="secondary"
                            className="!px-3 !py-2"
                            onClick={() => setAdjustItem(item)}
                            title="Tuzatish"
                          >
                            <SlidersHorizontal size={14} />
                          </Button>
                          <Button
                            variant="secondary"
                            className="!px-3 !py-2"
                            onClick={() => setEditItem(item)}
                          >
                            <Pencil size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {items.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                {debouncedQ || lowOnly
                  ? 'Mos yozuv topilmadi.'
                  : 'Ombor bo‘sh. «Mahsulot qo‘shish» yoki «Kirim» bilan boshlang.'}
              </p>
            ) : null}

            <Pagination
              page={page}
              pages={pages}
              total={total}
              pageSize={pageSize}
              disabled={loading}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
            />
          </div>
        ) : null}
      </Box>
      ) : null}

      <AddStockModal open={addOpen} onClose={() => setAddOpen(false)} onSaved={() => void load()} />
      <EditStockModal
        open={Boolean(editItem)}
        item={editItem}
        onClose={() => setEditItem(null)}
        onSaved={() => void load()}
      />
      <AdjustStockModal
        open={Boolean(adjustItem)}
        item={adjustItem}
        onClose={() => setAdjustItem(null)}
        onSaved={() => void load()}
      />
    </PageShell>
  )
}
