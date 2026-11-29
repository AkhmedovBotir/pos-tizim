import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import { Pencil, Plus, Search, Truck } from 'lucide-react'
import {
  api,
  type Supplier,
  type SupplierCreateInput,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { PhoneInput } from '@/shared/ui/PhoneInput'
import { Pagination } from '@/shared/ui/Pagination'
import { Modal } from '@/shared/ui/Modal'

const MODULE_ID = '23'

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })
}

function num(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  return Number.isNaN(n) ? 0 : n
}

const emptyForm = (): SupplierCreateInput => ({
  name: '',
  phone: '',
  address: '',
  note: '',
})

export function SuppliersPage() {
  const { t } = useTranslation('pages')
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [items, setItems] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [activeOnly, setActiveOnly] = useState(false)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Supplier | null>(null)
  const [form, setForm] = useState<SupplierCreateInput>(emptyForm())
  const [isActive, setIsActive] = useState(true)
  const [saving, setSaving] = useState(false)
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
      const data = await api.listSuppliers({
        page,
        page_size: pageSize,
        q: debouncedQ || undefined,
        active_only: activeOnly || undefined,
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
    if (!allowed) return
    void load()
  }, [allowed, page, pageSize, debouncedQ, activeOnly])

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm())
    setIsActive(true)
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (row: Supplier) => {
    setEditing(row)
    setForm({
      name: row.name,
      phone: row.phone ?? '',
      address: row.address ?? '',
      note: row.note ?? '',
    })
    setIsActive(row.is_active)
    setFormError('')
    setFormOpen(true)
  }

  const submitForm = async () => {
    if (!form.name.trim()) {
      setFormError('Nom majburiy')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone?.trim() || null,
        address: form.address?.trim() || null,
        note: form.note?.trim() || null,
      }
      if (editing) {
        await api.updateSupplier(editing.id, { ...payload, is_active: isActive })
      } else {
        await api.createSupplier(payload)
      }
      setFormOpen(false)
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title={t('suppliers.title', { defaultValue: 'Yetkazib beruvchilar' })}
      description={t('suppliers.description', {
        defaultValue: 'Yetkazib beruvchilar va kuryerlar ro‘yxati (bron / yetkazish).',
      })}
      actions={
        <Button onClick={openCreate}>
          <Plus size={16} />
          Yangi
        </Button>
      }
    >
      <Box title="Ro‘yxat">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="relative min-w-0 sm:min-w-[16rem] flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nom, telefon, manzil..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3 pl-9 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => {
                setActiveOnly(e.target.checked)
                setPage(1)
              }}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Faqat faol
          </label>
        </div>

        {error ? (
          <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        {loading ? (
          <p className="text-sm text-slate-500">{t('common:loading')}</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-slate-500">
            <Truck size={28} className="text-slate-300" />
            <p className="text-sm">Yetkazib beruvchi yo‘q</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs tracking-wide text-slate-500 uppercase">
                  <th className="px-2 py-2 font-medium">Nom</th>
                  <th className="px-2 py-2 font-medium">Telefon</th>
                  <th className="px-2 py-2 font-medium">Kirimlar</th>
                  <th className="px-2 py-2 font-medium">Summa</th>
                  <th className="px-2 py-2 font-medium">Holat</th>
                  <th className="px-2 py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id} className="border-b border-slate-50 hover:bg-slate-50/80">
                    <td className="px-2 py-2.5">
                      <p className="font-medium text-slate-800">{row.name}</p>
                      {row.address ? (
                        <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                          {row.address}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-2 py-2.5 text-slate-600">{row.phone || '—'}</td>
                    <td className="px-2 py-2.5 text-slate-700">{row.receipts_count}</td>
                    <td className="px-2 py-2.5 text-slate-700">
                      {money(num(row.receipts_total))}
                    </td>
                    <td className="px-2 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          row.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {row.is_active ? 'Faol' : 'Nofaol'}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                        title="Tahrirlash"
                      >
                        <Pencil size={14} />
                      </button>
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

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Tahrirlash' : 'Yangi yetkazib beruvchi'}
        description="Kirim hujjatida tanlash uchun"
      >
        <div className="space-y-3">
          <Input
            label="Nom"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            required
          />
          <PhoneInput
            label="Telefon"
            value={form.phone ?? ''}
            onChange={(val) => setForm((f) => ({ ...f, phone: val }))}
          />
          <Input
            label="Manzil"
            value={form.address ?? ''}
            onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
          />
          <Input
            label="Izoh"
            value={form.note ?? ''}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
          />
          {editing ? (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Faol
            </label>
          ) : null}
          {formError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>
          ) : null}
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFormOpen(false)}
              disabled={saving}
            >
              Bekor
            </Button>
            <Button type="button" onClick={() => void submitForm()} disabled={saving}>
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  )
}
