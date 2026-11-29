import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ChevronDown,
  ChevronRight,
  FolderTree,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { api, type Category, type Subcategory } from '@/shared/lib/api'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Pagination } from '@/shared/ui/Pagination'
import { CategoryFormModal } from '@/modules/categories/components/CategoryFormModal'
import { CategoryDeleteModal } from '@/modules/categories/components/CategoryDeleteModal'
import { SubcategoryFormModal } from '@/modules/categories/components/SubcategoryFormModal'
import { SubcategoryDeleteModal } from '@/modules/categories/components/SubcategoryDeleteModal'

type SubState = {
  items: Subcategory[]
  total: number
  page: number
  pages: number
  pageSize: number
  q: string
  loading: boolean
  error: string
}

const emptySubState = (): SubState => ({
  items: [],
  total: 0,
  page: 1,
  pages: 1,
  pageSize: 50,
  q: '',
  loading: false,
  error: '',
})

export function CategoriesPage() {
  const { t } = useTranslation('common')

  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')

  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [subsByCat, setSubsByCat] = useState<Record<number, SubState>>({})
  const subSearchTimers = useRef<Record<number, number>>({})

  const [catFormOpen, setCatFormOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<Category | null>(null)
  const [catDeleteOpen, setCatDeleteOpen] = useState(false)
  const [deletingCat, setDeletingCat] = useState<Category | null>(null)

  const [subFormOpen, setSubFormOpen] = useState(false)
  const [subParent, setSubParent] = useState<Category | null>(null)
  const [editingSub, setEditingSub] = useState<Subcategory | null>(null)
  const [subDeleteOpen, setSubDeleteOpen] = useState(false)
  const [deletingSub, setDeletingSub] = useState<Subcategory | null>(null)

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQ(search.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(t)
  }, [search])

  const loadCategories = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.listCategories({
        page,
        page_size: pageSize,
        q: debouncedQ || undefined,
      })
      setCategories(data.items)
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
    void loadCategories()
  }, [page, pageSize, debouncedQ])

  const loadSubs = async (
    categoryId: number,
    opts?: { page?: number; pageSize?: number; q?: string },
  ) => {
    const prev = subsByCat[categoryId] ?? emptySubState()
    const nextPage = opts?.page ?? prev.page
    const nextSize = opts?.pageSize ?? prev.pageSize
    const nextQ = opts?.q ?? prev.q

    setSubsByCat((map) => ({
      ...map,
      [categoryId]: { ...prev, page: nextPage, pageSize: nextSize, q: nextQ, loading: true, error: '' },
    }))

    try {
      const data = await api.listSubcategories(categoryId, {
        page: nextPage,
        page_size: nextSize,
        q: nextQ || undefined,
      })
      setSubsByCat((map) => ({
        ...map,
        [categoryId]: {
          items: data.items,
          total: data.total,
          page: data.page,
          pages: data.pages,
          pageSize: data.page_size,
          q: nextQ,
          loading: false,
          error: '',
        },
      }))
    } catch (err) {
      setSubsByCat((map) => ({
        ...map,
        [categoryId]: {
          ...(map[categoryId] ?? emptySubState()),
          loading: false,
          error: err instanceof Error ? err.message : 'Subkategoriyalar yuklanmadi',
        },
      }))
    }
  }

  const toggle = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
        if (!subsByCat[id]) void loadSubs(id)
      }
      return next
    })
  }

  const refresh = () => {
    void loadCategories()
    for (const id of expanded) {
      void loadSubs(id)
    }
  }

  return (
    <PageShell
      title="Kategoriyalar"
      description="Platforma katalogi: kategoriya va ichida subkategoriya."
      actions={
        <Button
          onClick={() => {
            setEditingCat(null)
            setCatFormOpen(true)
          }}
        >
          <Plus size={16} />
          Yangi kategoriya
        </Button>
      }
    >
      <Box
        title="Ro‘yxat"
        actions={<FolderTree size={18} className="text-emerald-600" />}
      >
        <div className="mb-4">
          <label className="relative block">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nom yoki code bo‘yicha qidirish..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-9 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>
        </div>

        {loading ? <p className="text-sm text-slate-500">{t('common:loading')}</p> : null}
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}

        {!loading && !error ? (
          <div className="space-y-2">
            {categories.map((cat) => {
              const isOpen = expanded.has(cat.id)
              const sub = subsByCat[cat.id]
              return (
                <div
                  key={cat.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <div className="flex flex-wrap items-center gap-2 px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggle(cat.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                      aria-label="Ochish"
                    >
                      {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900">
                        {cat.name}
                        <span
                          className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            cat.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {cat.is_active ? 'Faol' : 'Nofaol'}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {cat.subcategories_count.toLocaleString('uz-UZ')} ta subkategoriya
                        {cat.code ? ` · ${cat.code}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        className="!px-3 !py-2"
                        onClick={() => {
                          setSubParent(cat)
                          setEditingSub(null)
                          setSubFormOpen(true)
                          setExpanded((prev) => new Set(prev).add(cat.id))
                          if (!subsByCat[cat.id]) void loadSubs(cat.id)
                        }}
                      >
                        <Plus size={14} />
                        {/* Sub */}
                      </Button>
                      <Button
                        variant="secondary"
                        className="!px-3 !py-2"
                        onClick={() => {
                          setEditingCat(cat)
                          setCatFormOpen(true)
                        }}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        variant="danger"
                        className="!px-3 !py-2"
                        onClick={() => {
                          setDeletingCat(cat)
                          setCatDeleteOpen(true)
                        }}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>

                  {isOpen ? (
                    <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-2">
                      <div className="mb-2">
                        <input
                          value={sub?.q ?? ''}
                          onChange={(e) => {
                            const q = e.target.value
                            setSubsByCat((map) => ({
                              ...map,
                              [cat.id]: { ...(map[cat.id] ?? emptySubState()), q },
                            }))
                            const prevTimer = subSearchTimers.current[cat.id]
                            if (prevTimer) window.clearTimeout(prevTimer)
                            subSearchTimers.current[cat.id] = window.setTimeout(() => {
                              void loadSubs(cat.id, { page: 1, q })
                            }, 300)
                          }}
                          placeholder="Subkategoriya qidirish..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
                        />
                      </div>

                      {sub?.loading ? (
                        <p className="px-2 py-3 text-sm text-slate-500">{t('common:loading')}</p>
                      ) : null}
                      {sub?.error ? (
                        <p className="px-2 py-3 text-sm text-rose-600">{sub.error}</p>
                      ) : null}

                      {!sub?.loading && !sub?.error ? (
                        <>
                          {(sub?.items.length ?? 0) === 0 ? (
                            <p className="px-2 py-3 text-sm text-slate-500">
                              Subkategoriya yo‘q. «+» tugmasi bilan qo‘shing.
                            </p>
                          ) : (
                            <ul className="space-y-1">
                              {sub.items.map((item) => (
                                <li
                                  key={item.id}
                                  className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-3 py-2"
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium text-slate-800">
                                      {item.name}
                                      <span
                                        className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                          item.is_active
                                            ? 'bg-teal-50 text-teal-700'
                                            : 'bg-slate-100 text-slate-500'
                                        }`}
                                      >
                                        {item.is_active ? 'Faol' : 'Nofaol'}
                                      </span>
                                    </p>
                                    {item.code ? (
                                      <p className="text-[11px] text-slate-500">{item.code}</p>
                                    ) : null}
                                  </div>
                                  <Button
                                    variant="secondary"
                                    className="!px-3 !py-2"
                                    onClick={() => {
                                      setSubParent(cat)
                                      setEditingSub(item)
                                      setSubFormOpen(true)
                                    }}
                                  >
                                    <Pencil size={14} />
                                  </Button>
                                  <Button
                                    variant="danger"
                                    className="!px-3 !py-2"
                                    onClick={() => {
                                      setDeletingSub(item)
                                      setSubDeleteOpen(true)
                                    }}
                                  >
                                    <Trash2 size={14} />
                                  </Button>
                                </li>
                              ))}
                            </ul>
                          )}

                          {sub && sub.total > 0 ? (
                            <Pagination
                              page={sub.page}
                              pages={sub.pages}
                              total={sub.total}
                              pageSize={sub.pageSize}
                              onPageChange={(p) => void loadSubs(cat.id, { page: p })}
                              onPageSizeChange={(size) =>
                                void loadSubs(cat.id, { page: 1, pageSize: size })
                              }
                              className="mt-2 border-t-0 pt-2"
                            />
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )
            })}

            {categories.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                {debouncedQ
                  ? 'Qidiruv bo‘yicha kategoriya topilmadi.'
                  : 'Hali kategoriya yo‘q. «Yangi kategoriya» tugmasini bosing.'}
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

      <CategoryFormModal
        open={catFormOpen}
        category={editingCat}
        onClose={() => setCatFormOpen(false)}
        onSaved={refresh}
      />
      <CategoryDeleteModal
        open={catDeleteOpen}
        category={deletingCat}
        onClose={() => setCatDeleteOpen(false)}
        onDeleted={refresh}
      />
      <SubcategoryFormModal
        open={subFormOpen}
        category={subParent}
        subcategory={editingSub}
        onClose={() => setSubFormOpen(false)}
        onSaved={refresh}
      />
      <SubcategoryDeleteModal
        open={subDeleteOpen}
        subcategory={deletingSub}
        onClose={() => setSubDeleteOpen(false)}
        onDeleted={refresh}
      />
    </PageShell>
  )
}
