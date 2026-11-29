import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import { Eye, Gift, Plus, Search, Settings2, Star, UserRound } from 'lucide-react'
import {
  api,
  type Customer,
  type LoyaltyCustomerRow,
  type LoyaltyProfile,
  type LoyaltySettings,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { PhoneInput } from '@/shared/ui/PhoneInput'
import { Pagination } from '@/shared/ui/Pagination'
import { Modal } from '@/shared/ui/Modal'

const MODULE_ID = '08'

const LEDGER_LABEL: Record<string, string> = {
  earn: 'Yig‘ildi',
  redeem: 'Yechildi',
  adjust: 'Tuzatish',
  reverse: 'Bekor',
}

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })
}

function num(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  return Number.isNaN(n) ? 0 : n
}

export function CustomersPage() {
  const { t } = useTranslation('pages')
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [items, setItems] = useState<LoyaltyCustomerRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [members, setMembers] = useState(0)
  const [pointsTotal, setPointsTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [pointsOnly, setPointsOnly] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settings, setSettings] = useState<LoyaltySettings | null>(null)
  const [settingsForm, setSettingsForm] = useState({
    is_active: true,
    earn_amount: '10000',
    earn_points: '1',
    redeem_point_value: '100',
    min_redeem_points: '1',
  })
  const [savingSettings, setSavingSettings] = useState(false)

  const [profile, setProfile] = useState<LoyaltyProfile | null>(null)
  const [adjustPts, setAdjustPts] = useState('')
  const [adjustNote, setAdjustNote] = useState('')
  const [adjusting, setAdjusting] = useState(false)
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
      const data = await api.listLoyaltyCustomers({
        page,
        page_size: pageSize,
        q: debouncedQ || undefined,
        with_points_only: pointsOnly || undefined,
      })
      setItems(data.items)
      setTotal(data.total)
      setPages(data.pages)
      setPage(data.page)
      setMembers(data.members_count)
      setPointsTotal(num(data.points_total))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    if (!allowed) return
    void load()
  }, [allowed, page, pageSize, debouncedQ, pointsOnly])

  const openSettings = async () => {
    setFormError('')
    try {
      const s = await api.getLoyaltySettings()
      setSettings(s)
      setSettingsForm({
        is_active: s.is_active,
        earn_amount: String(num(s.earn_amount)),
        earn_points: String(num(s.earn_points)),
        redeem_point_value: String(num(s.redeem_point_value)),
        min_redeem_points: String(num(s.min_redeem_points)),
      })
      setSettingsOpen(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sozlamalar ochilmadi')
    }
  }

  const saveSettings = async () => {
    setSavingSettings(true)
    setFormError('')
    try {
      const s = await api.updateLoyaltySettings({
        is_active: settingsForm.is_active,
        earn_amount: num(settingsForm.earn_amount),
        earn_points: num(settingsForm.earn_points),
        redeem_point_value: num(settingsForm.redeem_point_value),
        min_redeem_points: num(settingsForm.min_redeem_points),
      })
      setSettings(s)
      setSettingsOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSavingSettings(false)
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
      await api.createCustomer({
        name: newName.trim(),
        phone: newPhone.trim() || null,
      })
      setCreateOpen(false)
      setNewName('')
      setNewPhone('')
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Yaratish xatosi')
    } finally {
      setSavingCustomer(false)
    }
  }

  const openProfile = async (c: Customer) => {
    setFormError('')
    setAdjustPts('')
    setAdjustNote('')
    try {
      const p = await api.getLoyaltyProfile(c.id)
      setProfile(p)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profil ochilmadi')
    }
  }

  const submitAdjust = async () => {
    if (!profile) return
    const pts = num(adjustPts)
    if (pts === 0) {
      setFormError('Ball 0 bo‘lmasin')
      return
    }
    setAdjusting(true)
    setFormError('')
    try {
      const p = await api.adjustLoyaltyPoints(profile.customer.id, {
        points: pts,
        note: adjustNote.trim() || null,
      })
      setProfile(p)
      setAdjustPts('')
      setAdjustNote('')
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Tuzatish xatosi')
    } finally {
      setAdjusting(false)
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title={t('customers.title', { defaultValue: 'Mijozlar va sodiqlik' })}
      description={t('customers.description', {
        defaultValue: 'CRM, ball yig‘ish va yechish sozlamalari.',
      })}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void openSettings()}>
            <Settings2 size={16} />
            Sozlamalar
          </Button>
          <Button
            onClick={() => {
              setFormError('')
              setCreateOpen(true)
            }}
          >
            <Plus size={16} />
            Yangi mijoz
          </Button>
        </div>
      }
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">Balli a’zolar</p>
          <p className="mt-1 flex items-center gap-2 text-xl font-semibold text-slate-900">
            <Star size={18} className="text-amber-500" />
            {members}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">Jami ball</p>
          <p className="mt-1 flex items-center gap-2 text-xl font-semibold text-emerald-700">
            <Gift size={18} />
            {money(pointsTotal)}
          </p>
        </div>
      </div>

      <Box title="Mijozlar">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="relative min-w-0 sm:min-w-[16rem] flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ism yoki telefon..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3 pl-9 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={pointsOnly}
              onChange={(e) => {
                setPointsOnly(e.target.checked)
                setPage(1)
              }}
              className="rounded border-slate-300 text-emerald-600"
            />
            Faqat balli
          </label>
        </div>

        {error ? (
          <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        {loading ? (
          <p className="text-sm text-slate-500">{t('common:loading')}</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-slate-500">
            <UserRound size={28} className="text-slate-300" />
            <p className="text-sm">Mijoz yo‘q</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs tracking-wide text-slate-500 uppercase">
                  <th className="px-2 py-2 font-medium">Mijoz</th>
                  <th className="px-2 py-2 font-medium">Telefon</th>
                  <th className="px-2 py-2 font-medium">Ball</th>
                  <th className="px-2 py-2 font-medium">Savdolar</th>
                  <th className="px-2 py-2 font-medium">Qarz</th>
                  <th className="px-2 py-2 text-right font-medium">Amallar</th>
                </tr>
              </thead>
              <tbody>
                {items.map(({ customer: c, sales_count, sales_total }) => (
                  <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50/80">
                    <td className="px-2 py-2.5 font-medium text-slate-800">
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        {c.name}
                        {c.telegram_chat_id ? (
                          <span
                            className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800"
                            title={`Telegram: ${c.telegram_chat_id}`}
                          >
                            TG
                          </span>
                        ) : null}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-slate-600">{c.phone || '—'}</td>
                    <td className="px-2 py-2.5 font-medium text-amber-700">
                      {money(num(c.loyalty_points))}
                    </td>
                    <td className="px-2 py-2.5 text-slate-600">
                      {sales_count} · {money(num(sales_total))}
                    </td>
                    <td className="px-2 py-2.5 text-rose-700">{money(num(c.balance))}</td>
                    <td className="px-2 py-2.5 text-right">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => void openProfile(c)} className="!px-2.5 !py-2" title="Ko‘rish" aria-label="Ko‘rish"
                      >
                        <Eye size={15} />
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

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yangi mijoz"
      >
        <div className="space-y-3">
          <Input label="Ism" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <PhoneInput
            label="Telefon"
            value={newPhone}
            onChange={setNewPhone}
          />
          {formError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={savingCustomer}>
              Bekor
            </Button>
            <Button onClick={() => void createCustomer()} disabled={savingCustomer}>
              {savingCustomer ? '...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Sodiqlik sozlamalari"
        description={
          settings
            ? `${num(settings.earn_points)} ball / ${money(num(settings.earn_amount))} so‘m`
            : undefined
        }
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
            Dastur faol
          </label>
          <Input
            label="Har qancha so‘m uchun"
            type="number"
            min="1"
            value={settingsForm.earn_amount}
            onChange={(e) => setSettingsForm((f) => ({ ...f, earn_amount: e.target.value }))}
          />
          <Input
            label="Necha ball beriladi"
            type="number"
            min="0.01"
            step="0.01"
            value={settingsForm.earn_points}
            onChange={(e) => setSettingsForm((f) => ({ ...f, earn_points: e.target.value }))}
          />
          <Input
            label="1 ball = so‘m (yechish)"
            type="number"
            min="1"
            value={settingsForm.redeem_point_value}
            onChange={(e) =>
              setSettingsForm((f) => ({ ...f, redeem_point_value: e.target.value }))
            }
          />
          <Input
            label="Minimal yechish (ball)"
            type="number"
            min="0"
            value={settingsForm.min_redeem_points}
            onChange={(e) =>
              setSettingsForm((f) => ({ ...f, min_redeem_points: e.target.value }))
            }
          />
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

      <Modal
        open={!!profile}
        onClose={() => setProfile(null)}
        title={profile ? profile.customer.name : 'Profil'}
        description={
          profile
            ? `${profile.customer.phone || 'Telefon yo‘q'} · Ball: ${money(num(profile.customer.loyalty_points))}`
            : undefined
        }
      >
        {profile ? (
          <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-xs text-slate-500">Savdolar</p>
                <p className="font-medium">
                  {profile.sales_count} · {money(num(profile.sales_total))}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-xs text-slate-500">Qarz</p>
                <p className="font-medium text-rose-700">
                  {money(num(profile.customer.balance))}
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
              <p className="text-sm font-medium text-slate-800">Ball tuzatish</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  label="Ball (+/−)"
                  type="number"
                  value={adjustPts}
                  onChange={(e) => setAdjustPts(e.target.value)}
                  placeholder="Masalan: 10 yoki -5"
                />
                <Input
                  label="Izoh"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={adjusting}
                onClick={() => void submitAdjust()}
              >
                Qo‘llash
              </Button>
            </div>

            {formError ? (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>
            ) : null}

            <div>
              <p className="mb-2 text-sm font-medium text-slate-800">Ball tarixi</p>
              {profile.ledger.length === 0 ? (
                <p className="text-sm text-slate-500">Hali yozuv yo‘q</p>
              ) : (
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
                  {profile.ledger.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800">
                          {LEDGER_LABEL[e.entry_type] ?? e.entry_type}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {e.note || e.created_by_name}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-medium ${
                          num(e.points) >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {num(e.points) > 0 ? '+' : ''}
                        {money(num(e.points))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-800">So‘nggi savdolar</p>
              {profile.recent_sales.length === 0 ? (
                <p className="text-sm text-slate-500">Savdo yo‘q</p>
              ) : (
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
                  {profile.recent_sales.map((s) => (
                    <li key={s.id} className="flex justify-between px-3 py-2">
                      <span>#{s.id}</span>
                      <span>{money(num(s.total))}</span>
                      <span className="text-slate-500">
                        {new Date(s.created_at).toLocaleDateString('uz-UZ')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </PageShell>
  )
}
