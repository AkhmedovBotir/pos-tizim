import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import { Medal, Settings2, Trophy, User } from 'lucide-react'
import {
  api,
  type MotivationLeaderboard,
  type MotivationLevel,
  type MotivationMe,
  type MotivationSettings,
  type MotivationSortBy,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

const MODULE_ID = '18'

const LEVEL_LABEL: Record<MotivationLevel, string> = {
  none: '—',
  bronze: 'Bronza',
  silver: 'Kumush',
  gold: 'Oltin',
  platinum: 'Platina',
}

const LEVEL_STYLE: Record<MotivationLevel, string> = {
  none: 'bg-slate-100 text-slate-600',
  bronze: 'bg-amber-100 text-amber-900',
  silver: 'bg-slate-200 text-slate-800',
  gold: 'bg-yellow-100 text-yellow-900',
  platinum: 'bg-cyan-100 text-cyan-900',
}

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 0 })
}

function num(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  return Number.isNaN(n) ? 0 : n
}

function toInputDate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function presetMonth() {
  const to = new Date()
  const from = new Date(to.getFullYear(), to.getMonth(), 1)
  return { from: toInputDate(from), to: toInputDate(to) }
}

type Tab = 'board' | 'me' | 'settings'

type SettingsForm = {
  is_active: boolean
  daily_goal: string
  monthly_goal: string
  points_per_sale: string
  points_per_100k: string
  level_bronze: string
  level_silver: string
  level_gold: string
  level_platinum: string
  note: string
}

function settingsToForm(s: MotivationSettings): SettingsForm {
  return {
    is_active: s.is_active,
    daily_goal: String(num(s.daily_goal) || ''),
    monthly_goal: String(num(s.monthly_goal) || ''),
    points_per_sale: String(num(s.points_per_sale)),
    points_per_100k: String(num(s.points_per_100k)),
    level_bronze: String(num(s.level_bronze)),
    level_silver: String(num(s.level_silver)),
    level_gold: String(num(s.level_gold)),
    level_platinum: String(num(s.level_platinum)),
    note: s.note || '',
  }
}

function ProgressBar({ pct, label }: { pct: number; label: string }) {
  const w = Math.max(0, Math.min(100, pct))
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-slate-600">
        <span>{label}</span>
        <span>{w.toFixed(0)}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all"
          style={{ width: `${w}%` }}
        />
      </div>
    </div>
  )
}

export function MotivationPage() {
  const { t } = useTranslation('pages')
  const { hasModule, actor } = useAuth()
  const allowed = hasModule(MODULE_ID)
  const initial = presetMonth()

  const [tab, setTab] = useState<Tab>('board')
  const [dateFrom, setDateFrom] = useState(initial.from)
  const [dateTo, setDateTo] = useState(initial.to)
  const [sortBy, setSortBy] = useState<MotivationSortBy>('points')
  const [board, setBoard] = useState<MotivationLeaderboard | null>(null)
  const [me, setMe] = useState<MotivationMe | null>(null)
  const [form, setForm] = useState<SettingsForm | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const load = useEffectEvent(async () => {
    if (!allowed) return
    setLoading(true)
    setError('')
    try {
      const [b, m] = await Promise.all([
        api.motivationLeaderboard({
          date_from: dateFrom,
          date_to: dateTo,
          sort_by: sortBy,
        }),
        api.motivationMe({ date_from: dateFrom, date_to: dateTo }),
      ])
      setBoard(b)
      setMe(m)
      setForm(settingsToForm(b.settings))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    void load()
  }, [dateFrom, dateTo, sortBy, allowed])

  if (!allowed) return <Navigate to="/" replace />

  const saveSettings = async () => {
    if (!form) return
    setSaving(true)
    setError('')
    setOk('')
    try {
      const updated = await api.updateMotivationSettings({
        is_active: form.is_active,
        daily_goal: num(form.daily_goal),
        monthly_goal: num(form.monthly_goal),
        points_per_sale: num(form.points_per_sale),
        points_per_100k: num(form.points_per_100k),
        level_bronze: num(form.level_bronze),
        level_silver: num(form.level_silver),
        level_gold: num(form.level_gold),
        level_platinum: num(form.level_platinum),
        note: form.note.trim() || null,
      })
      setForm(settingsToForm(updated))
      setOk('Sozlamalar saqlandi')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const tabs: { id: Tab; label: string; icon: typeof Trophy }[] = [
    { id: 'board', label: 'Reyting', icon: Trophy },
    { id: 'me', label: 'Mening natijam', icon: User },
    { id: 'settings', label: 'Sozlamalar', icon: Settings2 },
  ]

  return (
    <PageShell
      title={t('motivation.title', { defaultValue: 'Kassir motivatsiyasi' })}
      description={t('motivation.description', {
        defaultValue: 'Reyting, ball, daraja va kunlik/oylik maqsadlar.',
      })}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${
                  tab === t.id
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                } border border-slate-200`}
              >
                <Icon size={16} />
                {t.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block text-xs text-slate-500">Dan</span>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs text-slate-500">Gacha</span>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </label>
          {tab === 'board' ? (
            <label className="text-sm">
              <span className="mb-1 block text-xs text-slate-500">Saralash</span>
              <select
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as MotivationSortBy)}
              >
                <option value="points">Ball</option>
                <option value="sales">Savdo summasi</option>
                <option value="count">Savdo soni</option>
              </select>
            </label>
          ) : null}
          <Button type="button" variant="secondary" onClick={() => void load()}>
            Yangilash
          </Button>
        </div>

        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}
        {ok ? (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{ok}</p>
        ) : null}

        {loading ? (
          <p className="text-sm text-slate-500">{t('common:loading')}</p>
        ) : null}

        {!loading && tab === 'board' && board ? (
          <Box title="Reyting jadvali">
            {board.my_rank ? (
              <p className="mb-3 text-sm text-emerald-700">
                Sizning o‘rningiz: <strong>#{board.my_rank}</strong>
              </p>
            ) : null}
            {board.people.length === 0 ? (
              <p className="text-sm text-slate-500">Bu davrda savdo yo‘q.</p>
            ) : (
              <ul className="space-y-2">
                {board.people.map((p) => (
                  <li
                    key={`${p.subject_type}-${p.employee_id ?? 'o'}`}
                    className={`flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2.5 ${
                      p.is_me
                        ? 'border-emerald-200 bg-emerald-50/60'
                        : 'border-slate-100 bg-white'
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 place-items-center rounded-full text-sm font-bold ${
                        p.rank === 1
                          ? 'bg-yellow-100 text-yellow-800'
                          : p.rank === 2
                            ? 'bg-slate-200 text-slate-700'
                            : p.rank === 3
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-50 text-slate-600'
                      }`}
                    >
                      {p.rank <= 3 ? <Medal size={14} /> : p.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">
                        {p.display_name}
                        {p.is_me ? (
                          <span className="ml-2 text-xs text-emerald-700">(siz)</span>
                        ) : null}
                      </p>
                      <p className="text-xs text-slate-500">
                        {p.sales_count} ta savdo · {money(num(p.sales_total))} so‘m
                      </p>
                    </div>
                    <span
                      className={`rounded-lg px-2 py-1 text-xs font-medium ${LEVEL_STYLE[p.level]}`}
                    >
                      {LEVEL_LABEL[p.level]}
                    </span>
                    <span className="text-sm font-semibold text-slate-800">
                      {money(num(p.points))} ball
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Jami: {board.total_count} savdo · {money(num(board.total_sales))} so‘m
            </p>
          </Box>
        ) : null}

        {!loading && tab === 'me' && me ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Box title="Mening reytingim">
              {me.person ? (
                <div className="space-y-2">
                  <p className="text-2xl font-semibold text-slate-900">#{me.person.rank}</p>
                  <p className="text-sm text-slate-600">{me.person.display_name}</p>
                  <p className="text-sm">
                    <span className="font-medium">{money(num(me.person.points))}</span> ball ·{' '}
                    <span className={`rounded-md px-1.5 py-0.5 text-xs ${LEVEL_STYLE[me.person.level]}`}>
                      {LEVEL_LABEL[me.person.level]}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {me.person.sales_count} savdo · {money(num(me.person.sales_total))} so‘m
                    (tanlangan davr)
                  </p>
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  Bu davrda sizning savdolaringiz yo‘q
                  {actor === 'employee' ? '' : ' (egasi sifatida).'}.
                </p>
              )}
            </Box>
            <Box title="Maqsadlar">
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-sm text-slate-700">
                    Bugun: {money(num(me.today_sales))} / {money(num(me.daily_goal))} so‘m
                  </p>
                  <ProgressBar pct={num(me.daily_progress_pct)} label="Kunlik maqsad" />
                </div>
                <div>
                  <p className="mb-2 text-sm text-slate-700">
                    Shu oy: {money(num(me.month_sales))} / {money(num(me.monthly_goal))} so‘m
                  </p>
                  <ProgressBar pct={num(me.monthly_progress_pct)} label="Oylik maqsad" />
                </div>
                {num(me.daily_goal) <= 0 && num(me.monthly_goal) <= 0 ? (
                  <p className="text-xs text-amber-700">
                    Maqsadlar 0 — Sozlamalardan kunlik/oylik summani kiriting.
                  </p>
                ) : null}
              </div>
            </Box>
          </div>
        ) : null}

        {!loading && tab === 'settings' && form ? (
          <Box title="Motivatsiya sozlamalari">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                />
                Modul faol (reyting hisoblanadi)
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs text-slate-500">Kunlik maqsad (so‘m)</span>
                <Input
                  value={form.daily_goal}
                  onChange={(e) => setForm({ ...form, daily_goal: e.target.value })}
                  inputMode="decimal"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs text-slate-500">Oylik maqsad (so‘m)</span>
                <Input
                  value={form.monthly_goal}
                  onChange={(e) => setForm({ ...form, monthly_goal: e.target.value })}
                  inputMode="decimal"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs text-slate-500">Ball / 1 savdo</span>
                <Input
                  value={form.points_per_sale}
                  onChange={(e) => setForm({ ...form, points_per_sale: e.target.value })}
                  inputMode="decimal"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs text-slate-500">Ball / 100 000 so‘m</span>
                <Input
                  value={form.points_per_100k}
                  onChange={(e) => setForm({ ...form, points_per_100k: e.target.value })}
                  inputMode="decimal"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs text-slate-500">Bronza (ball)</span>
                <Input
                  value={form.level_bronze}
                  onChange={(e) => setForm({ ...form, level_bronze: e.target.value })}
                  inputMode="decimal"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs text-slate-500">Kumush (ball)</span>
                <Input
                  value={form.level_silver}
                  onChange={(e) => setForm({ ...form, level_silver: e.target.value })}
                  inputMode="decimal"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs text-slate-500">Oltin (ball)</span>
                <Input
                  value={form.level_gold}
                  onChange={(e) => setForm({ ...form, level_gold: e.target.value })}
                  inputMode="decimal"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs text-slate-500">Platina (ball)</span>
                <Input
                  value={form.level_platinum}
                  onChange={(e) => setForm({ ...form, level_platinum: e.target.value })}
                  inputMode="decimal"
                />
              </label>
              <label className="text-sm sm:col-span-2">
                <span className="mb-1 block text-xs text-slate-500">Izoh</span>
                <Input
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                />
              </label>
            </div>
            <div className="mt-4">
              <Button type="button" disabled={saving} onClick={() => void saveSettings()}>
                {saving ? 'Saqlanmoqda…' : 'Saqlash'}
              </Button>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Ball = (savdo soni × ball/savdo) + (savdo summasi / 100 000 × ball/100k). Darajalar
              o‘sish tartibida bo‘lishi kerak.
            </p>
          </Box>
        ) : null}
      </div>
    </PageShell>
  )
}
