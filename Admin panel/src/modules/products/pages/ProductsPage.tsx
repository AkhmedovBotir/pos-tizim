import { useEffect, useEffectEvent, useState } from 'react'
import { Package, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { api, productImageSrc, type Product } from '@/shared/lib/api'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Pagination } from '@/shared/ui/Pagination'
import { ProductFormModal } from '@/modules/products/components/ProductFormModal'
import { ProductDeleteModal } from '@/modules/products/components/ProductDeleteModal'
import { useTranslation } from 'react-i18next'

export function ProductsPage() {
  const { t } = useTranslation('common')

  const [items, setItems] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState<Product | null>(null)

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
      const data = await api.listProducts({
        page,
        page_size: pageSize,
        q: debouncedQ || undefined,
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
    void load()
  }, [page, pageSize, debouncedQ])

  return (
    <PageShell
      title="Mahsulotlar"
      description="Platforma MXIK katalogi — kategoriya/subkategoriya bilan bog‘langan."
      actions={
        <Button
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <Plus size={16} />
          Yangi mahsulot
        </Button>
      }
    >
      <Box title="Ro‘yxat" actions={<Package size={18} className="text-emerald-600" />}>
        <div className="mb-4">
          <label className="relative block">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nom, MXIK, shtrix-kod yoki brend..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-9 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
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
                    <th className="px-3 py-2.5">Rasm</th>
                    <th className="px-3 py-2.5">Mahsulot</th>
                    <th className="px-3 py-2.5">MXIK</th>
                    <th className="px-3 py-2.5">Shtrix</th>
                    <th className="px-3 py-2.5">Kategoriya</th>
                    <th className="px-3 py-2.5">Holat</th>
                    <th className="px-3 py-2.5 text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {items.map((p) => (
                    <tr key={p.id} className="align-top hover:bg-slate-50/80">
                      <td className="px-3 py-2.5">
                        {p.images?.[0] ? (
                          <img
                            src={productImageSrc(p.images[0].url)}
                            alt=""
                            className="h-10 w-10 rounded-lg object-cover ring-1 ring-slate-200"
                          />
                        ) : (
                          <span className="grid h-10 w-10 place-items-center rounded-lg bg-slate-100 text-[10px] text-slate-400">
                            —
                          </span>
                        )}
                      </td>
                      <td className="max-w-xs px-3 py-2.5">
                        <p className="font-medium text-slate-900">{p.name}</p>
                        {p.brand ? (
                          <p className="text-xs text-slate-500">{p.brand}</p>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-700">
                        {p.mxik_code}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">
                        {p.barcode || '—'}
                      </td>
                      <td className="max-w-[14rem] px-3 py-2.5 text-xs text-slate-600">
                        {p.category_name || '—'}
                        {p.subcategory_name ? (
                          <span className="mt-0.5 block text-slate-400">{p.subcategory_name}</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            p.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {p.is_active ? 'Faol' : 'Nofaol'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="secondary"
                            className="!px-3 !py-2"
                            onClick={() => {
                              setEditing(p)
                              setFormOpen(true)
                            }}
                          >
                            <Pencil size={14} />
                          </Button>
                          <Button
                            variant="danger"
                            className="!px-3 !py-2"
                            onClick={() => {
                              setDeleting(p)
                              setDeleteOpen(true)
                            }}
                          >
                            <Trash2 size={14} />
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
                {debouncedQ
                  ? 'Qidiruv bo‘yicha mahsulot topilmadi.'
                  : 'Hali mahsulot yo‘q. Import qiling yoki «Yangi mahsulot» bosing.'}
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

      <ProductFormModal
        open={formOpen}
        product={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => void load()}
      />
      <ProductDeleteModal
        open={deleteOpen}
        product={deleting}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => void load()}
      />
    </PageShell>
  )
}
