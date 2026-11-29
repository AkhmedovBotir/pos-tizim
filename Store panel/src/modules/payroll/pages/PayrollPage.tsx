import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import { Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import {
  api,
  type Employee,
  type PayMode,
  type PayrollCalc,
  type PayrollProfile,
  type PayrollProfileUpsert,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Modal } from '@/shared/ui/Modal'

const MODULE_ID = '13'

const MODE_LABEL: Record<PayMode, string> = {
  salary: 'Faqat ish haqi',
  kpi: 'Faqat KPI',
  salary_kpi: 'Ish haqi + KPI',
}

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })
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

type FormState = {
  subject_type: 'owner' | 'employee'
  employee_id: number | ''
  display_name: string
  pay_mode: PayMode
  fixed_salary: string
  kpi_percent: string
  note: string
  is_active: boolean
}

function emptyForm(): FormState {
  return {
    subject_type: 'employee',
    employee_id: '',
    display_name: '',
    pay_mode: 'salary',
    fixed_salary: '',
    kpi_percent: '',
    note: '',
    is_active: true,
  }
}

export function PayrollPage() {
  const { t } = useTranslation('pages')
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const initial = presetMonth()
  const [dateFrom, setDateFrom] = useState(initial.from)
  const [dateTo, setDateTo] = useState(initial.to)
  const [profiles, setProfiles] = useState<PayrollProfile[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [calc, setCalc] = useState<PayrollCalc | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<PayrollProfile | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm())
  const [saving, setSaving] = useState(false)

  const load = useEffectEvent(async () => {
    if (!allowed) return
    setLoading(true)
    setError('')
    try {
      const [p, e, c] = await Promise.all([
        api.listPayrollProfiles(),
        api.listEmployees().catch(() => [] as Employee[]),
        api.calculatePayroll({ date_from: dateFrom, date_to: dateTo }),
      ])
      setProfiles(p)
      setEmployees(e.filter((x) => x.is_active))
      setCalc(c)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    void load()
  }, [dateFrom, dateTo, allowed])

  if (!allowed) return <Navigate to="/" replace />

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm())
    setModalOpen(true)
  }

  const openEdit = (p: PayrollProfile) => {
    setEditing(p)
    setForm({
      subject_type: p.subject_type,
      employee_id: p.employee_id ?? '',
      display_name: p.display_name,
      pay_mode: p.pay_mode,
      fixed_salary: String(num(p.fixed_salary) || ''),
      kpi_percent: String(num(p.kpi_percent) || ''),
      note: p.note || '',
      is_active: p.is_active,
    })
    setModalOpen(true)
  }

  const onEmployeePick = (id: number | '') => {
    if (id === '') {
      setForm((f) => ({ ...f, employee_id: '', display_name: '' }))
      return
    }
    const emp = employees.find((x) => x.id === id)
    setForm((f) => ({
      ...f,
      subject_type: 'employee',
      employee_id: id,
      display_name: emp?.name || f.display_name,
    }))
  }

  const saveProfile = async () => {
    setSaving(true)
    setError('')
    setOk('')
    try {
      const payload: PayrollProfileUpsert = {
        subject_type: form.subject_type,
        employee_id: form.subject_type === 'owner' ? null : Number(form.employee_id) || null,
        display_name:
          form.display_name.trim() ||
          (form.subject_type === 'owner' ? 'Do‘kon egasi' : 'Xodim'),
        pay_mode: form.pay_mode,
        fixed_salary: Number(form.fixed_salary) || 0,
        kpi_percent: Number(form.kpi_percent) || 0,
        is_active: form.is_active,
        note: form.note.trim() || null,
      }
      if (form.subject_type === 'employee' && !payload.employee_id) {
        throw new Error('Xodimni tanlang')
      }
      if (editing) {
        await api.updatePayrollProfile(editing.id, payload)
      } else {
        await api.upsertPayrollProfile(payload)
      }
      setModalOpen(false)
      setOk('Saqlandi')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const removeProfile = async (id: number) => {
    if (!window.confirm('Profil o‘chirilsinmi?')) return
    try {
      await api.deletePayrollProfile(id)
      setOk('O‘chirildi')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'O‘chirish xatosi')
    }
  }

  const needsSalary = form.pay_mode === 'salary' || form.pay_mode === 'salary_kpi'
  const needsKpi = form.pay_mode === 'kpi' || form.pay_mode === 'salary_kpi'

  return (
    <PageShell
      title={t('payroll.title', { defaultValue: 'Ish haqi va KPI' })}
      description={t('payroll.description', {
        defaultValue: 'Har xodim uchun: faqat oylik, faqat KPI yoki ikkalasi. Hisob savdo asosida.',
      })}
    >
      <div className="space-y-4">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}
        {ok ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {ok}
          </div>
        ) : null}

        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <Input
            label="Dan"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <Input
            label="Gacha"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              const r = presetMonth()
              setDateFrom(r.from)
              setDateTo(r.to)
            }}
          >
            Shu oy
          </Button>
          <div className="ml-auto">
            <Button type="button" onClick={openCreate}>
              <Plus size={14} />
              Profil qo‘shish
            </Button>
          </div>
        </div>

        {calc ? (
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: 'Savdo', value: calc.total_sales },
              { label: 'Ish haqi qismi', value: calc.total_salary },
              { label: 'KPI qismi', value: calc.total_kpi },
              { label: 'Jami to‘lov', value: calc.total_payout, accent: true },
            ].map((c) => (
              <div
                key={c.label}
                className={`rounded-2xl border px-4 py-3 ${
                  c.accent
                    ? 'border-emerald-200 bg-emerald-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <p className="text-xs text-slate-500">{c.label}</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">
                  {money(num(c.value))}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        <Box title="Davr hisobi">
          {loading ? (
            <p className="text-sm text-slate-500">{t('common:loading')}</p>
          ) : !calc?.people.length ? (
            <p className="text-sm text-slate-500">
              Hali profil yo‘q. «Profil qo‘shish» orqali xodimga rejim belgilang.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500">
                    <th className="px-2 py-2 font-medium">Xodim</th>
                    <th className="px-2 py-2 font-medium">Rejim</th>
                    <th className="px-2 py-2 font-medium">Savdo</th>
                    <th className="px-2 py-2 font-medium">Oylik</th>
                    <th className="px-2 py-2 font-medium">KPI</th>
                    <th className="px-2 py-2 font-medium">Jami</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.people.map((row) => (
                    <tr
                      key={`${row.subject_type}-${row.employee_id ?? 'o'}`}
                      className="border-b border-slate-50"
                    >
                      <td className="px-2 py-2.5">
                        <p className="font-medium text-slate-800">{row.display_name}</p>
                        <p className="text-[11px] text-slate-400">
                          {row.subject_type === 'owner' ? 'Egasi' : 'Xodim'} ·{' '}
                          {row.sales_count} ta chek
                          {!row.has_profile ? ' · profil yo‘q' : ''}
                        </p>
                      </td>
                      <td className="px-2 py-2.5 text-slate-600">
                        {row.pay_mode ? MODE_LABEL[row.pay_mode] : '—'}
                        {row.pay_mode && (row.pay_mode === 'kpi' || row.pay_mode === 'salary_kpi')
                          ? ` (${num(row.kpi_percent)}%)`
                          : ''}
                      </td>
                      <td className="px-2 py-2.5">{money(num(row.sales_total))}</td>
                      <td className="px-2 py-2.5">{money(num(row.salary_part))}</td>
                      <td className="px-2 py-2.5">{money(num(row.kpi_part))}</td>
                      <td className="px-2 py-2.5 font-semibold text-emerald-800">
                        {money(num(row.payout_total))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Box>

        <Box
          title="To‘lov profillari"
          actions={
            <span className="text-xs text-slate-400">{profiles.length} ta</span>
          }
        >
          {profiles.length === 0 ? (
            <p className="text-sm text-slate-500">Profil qo‘shilmagan.</p>
          ) : (
            <ul className="space-y-2">
              {profiles.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 px-3 py-2.5"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                    <Wallet size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-800">{p.display_name}</p>
                    <p className="text-xs text-slate-500">
                      {MODE_LABEL[p.pay_mode]}
                      {p.pay_mode !== 'kpi' ? ` · oylik ${money(num(p.fixed_salary))}` : ''}
                      {p.pay_mode !== 'salary' ? ` · KPI ${num(p.kpi_percent)}%` : ''}
                      {!p.is_active ? ' · o‘chirilgan' : ''}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    className="!px-2 !py-1.5"
                    onClick={() => openEdit(p)}
                  >
                    <Pencil size={14} />
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="!px-2 !py-1.5 text-rose-600"
                    onClick={() => void removeProfile(p.id)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Box>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Profilni tahrirlash' : 'Yangi to‘lov profili'}
        size="md"
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Kim</label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={`rounded-xl px-3 py-2 text-sm ${
                  form.subject_type === 'employee'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
                onClick={() =>
                  setForm((f) => ({ ...f, subject_type: 'employee', employee_id: '' }))
                }
                disabled={Boolean(editing)}
              >
                Xodim
              </button>
              <button
                type="button"
                className={`rounded-xl px-3 py-2 text-sm ${
                  form.subject_type === 'owner'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    subject_type: 'owner',
                    employee_id: '',
                    display_name: f.display_name || 'Do‘kon egasi',
                  }))
                }
                disabled={Boolean(editing)}
              >
                Egasi
              </button>
            </div>
          </div>

          {form.subject_type === 'employee' && !editing ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Xodim</label>
              <select
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                value={form.employee_id === '' ? '' : String(form.employee_id)}
                onChange={(e) =>
                  onEmployeePick(e.target.value ? Number(e.target.value) : '')
                }
              >
                <option value="">Tanlang...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.role_name})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <Input
            label="Ko‘rsatiladigan nom"
            value={form.display_name}
            onChange={(e) => setForm({ ...form, display_name: e.target.value })}
          />

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Hisoblash turi
            </label>
            <div className="grid gap-2">
              {(Object.keys(MODE_LABEL) as PayMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setForm({ ...form, pay_mode: mode })}
                  className={`rounded-xl border px-3 py-2.5 text-left text-sm ${
                    form.pay_mode === mode
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="font-medium">{MODE_LABEL[mode]}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">
                    {mode === 'salary' && 'Faqat belgilangan oylik'}
                    {mode === 'kpi' && 'Faqat savdo foizi (KPI)'}
                    {mode === 'salary_kpi' && 'Oylik + savdo foizi'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {needsSalary ? (
            <Input
              label="Oylik (so‘m)"
              type="number"
              value={form.fixed_salary}
              onChange={(e) => setForm({ ...form, fixed_salary: e.target.value })}
            />
          ) : null}
          {needsKpi ? (
            <Input
              label="KPI foizi (% savdodan)"
              type="number"
              value={form.kpi_percent}
              onChange={(e) => setForm({ ...form, kpi_percent: e.target.value })}
            />
          ) : null}

          <Input
            label="Izoh (ixtiyoriy)"
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
          />

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            Faol
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Bekor
            </Button>
            <Button type="button" disabled={saving} onClick={() => void saveProfile()}>
              {saving ? '...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  )
}
