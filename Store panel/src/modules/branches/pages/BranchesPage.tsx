import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import { Building2, Plus, Star } from 'lucide-react'
import {
  api,
  type BranchCreateInput,
  type HqSummary,
  type StoreBranch,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { PhoneInput } from '@/shared/ui/PhoneInput'
import { Modal } from '@/shared/ui/Modal'

const MODULE_ID = '11'

const emptyForm = (): BranchCreateInput => ({
  name: '',
  code: '',
  city: '',
  address: '',
  phone: '',
})

export function BranchesPage() {
  const { t } = useTranslation('pages')
  const { hasModule, multiBranchEnabled, activeBranch, setActiveBranch, refreshMe } =
    useAuth()
  const allowed = hasModule(MODULE_ID)

  const [hq, setHq] = useState<HqSummary | null>(null)
  const [items, setItems] = useState<StoreBranch[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const load = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const [summary, list] = await Promise.all([
        api.getHqSummary(),
        api.listBranches(false),
      ])
      setHq(summary)
      setItems(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    if (!allowed) return
    void load()
  }, [allowed])

  if (!allowed) return <Navigate to="/" replace />

  const create = async () => {
    if (!form.name.trim()) {
      setError('Filial nomi majburiy')
      return
    }
    setSaving(true)
    setError('')
    try {
      await api.createBranch({
        name: form.name.trim(),
        code: form.code?.trim() || null,
        city: form.city?.trim() || null,
        address: form.address?.trim() || null,
        phone: form.phone?.trim() || null,
      })
      setFormOpen(false)
      setForm(emptyForm())
      await refreshMe()
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const makeMain = async (id: number) => {
    setError('')
    try {
      await api.setMainBranch(id)
      await refreshMe()
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xato')
    }
  }

  const toggleActive = async (b: StoreBranch) => {
    setError('')
    try {
      await api.updateBranch(b.id, { is_active: !b.is_active })
      await refreshMe()
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xato')
    }
  }

  const selectBranch = async (id: number) => {
    await setActiveBranch(id)
  }

  return (
    <PageShell
      title={t('branches.title', { defaultValue: 'Multi-filial va markaziy boshqaruv' })}
      description={t('branches.description', {
        defaultValue:
          'Filiallar, ombor va smena tanlangan filialga bog‘lanadi. Modul yopiq bo‘lsa tizim bitta asosiy filialda ishlaydi.',
      })}
    >
      {error ? (
        <Box className="border-rose-200 bg-rose-50 text-sm text-rose-700">{error}</Box>
      ) : null}

      {hq ? (
        <Box title="Markaziy boshqaruv">
          <p className="text-sm text-slate-600">{hq.message}</p>
          <p className="mt-2 text-xs text-slate-500">
            Holat:{' '}
            <span className={hq.multi_branch_enabled ? 'text-emerald-700' : 'text-amber-700'}>
              {hq.multi_branch_enabled ? 'Multi-filial yoqilgan' : 'Bitta do‘kon rejimi'}
            </span>
            {activeBranch ? ` · Joriy: ${activeBranch.name}` : null}
          </p>
        </Box>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {loading ? 'Yuklanmoqda...' : `${items.length} filial`}
        </p>
        <Button
          type="button"
          disabled={!multiBranchEnabled}
          onClick={() => {
            setForm(emptyForm())
            setFormOpen(true)
          }}
        >
          <Plus size={16} />
          Filial qo‘shish
        </Button>
      </div>

      {!multiBranchEnabled ? (
        <Box className="text-sm text-amber-800">
          Admin panelda «Multi-filial» (11) moduli ochilmagan bo‘lsa, tizim bitta asosiy
          ombor/smena bilan ishlaydi. Modulni ochgach shu yerda filiallar qo‘shiladi.
        </Box>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((b) => {
          const selected = activeBranch?.id === b.id
          return (
            <Box key={b.id} className={selected ? 'border-emerald-300 ring-1 ring-emerald-200' : ''}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Building2 size={16} className="text-emerald-600" />
                    <p className="truncate font-semibold text-slate-900">{b.name}</p>
                    {b.is_main ? (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                        Asosiy
                      </span>
                    ) : null}
                    {!b.is_active ? (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                        Nofaol
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Kod: {b.code}
                    {b.city ? ` · ${b.city}` : ''}
                  </p>
                  {b.address ? (
                    <p className="mt-0.5 text-xs text-slate-500">{b.address}</p>
                  ) : null}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant={selected ? 'primary' : 'secondary'}
                  disabled={!b.is_active}
                  onClick={() => void selectBranch(b.id)}
                >
                  {selected ? 'Tanlangan' : 'Shu filialda ishlash'}
                </Button>
                {!b.is_main && multiBranchEnabled ? (
                  <Button type="button" variant="secondary" onClick={() => void makeMain(b.id)}>
                    <Star size={14} />
                    Asosiy qilish
                  </Button>
                ) : null}
                {!b.is_main && multiBranchEnabled ? (
                  <Button type="button" variant="secondary" onClick={() => void toggleActive(b)}>
                    {b.is_active ? 'O‘chirish' : 'Faollashtirish'}
                  </Button>
                ) : null}
              </div>
            </Box>
          )
        })}
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Yangi filial"
      >
        <div className="space-y-3">
          <Input
            label="Nomi"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Masalan: Chilonzor filiali"
          />
          <Input
            label="Kod (ixtiyoriy)"
            value={form.code ?? ''}
            onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
            placeholder="chilonzor"
          />
          <Input
            label="Shahar"
            value={form.city ?? ''}
            onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
          />
          <Input
            label="Manzil"
            value={form.address ?? ''}
            onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
          />
          <PhoneInput
            label="Telefon"
            value={form.phone ?? ''}
            onChange={(val) => setForm((f) => ({ ...f, phone: val }))}
          />
          <p className="text-xs text-slate-500">
            Yangi filial ombori bo‘sh bo‘ladi — kirim va smenani shu filialda oching.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Bekor
            </Button>
            <Button type="button" disabled={saving} onClick={() => void create()}>
              {saving ? 'Saqlanmoqda...' : 'Yaratish'}
            </Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  )
}
