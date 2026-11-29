import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Pencil, Plus, Trash2, Users } from 'lucide-react'
import {
  api,
  type Employee,
  type ShiftAccess,
  type ShiftTemplate,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Modal } from '@/shared/ui/Modal'

const MODULE_ID = '05'

function formatTimeLabel(value: string) {
  return value.slice(0, 5)
}

function toTimeInput(value: string) {
  return value.slice(0, 5)
}

type TemplateForm = {
  name: string
  start_time: string
  end_time: string
  is_active: boolean
  employee_ids: number[]
}

const emptyForm = (): TemplateForm => ({
  name: '',
  start_time: '08:00',
  end_time: '13:00',
  is_active: true,
  employee_ids: [],
})

export function ShiftsPage() {
  const { t } = useTranslation(['shifts', 'common'])
  const { hasModule, actor } = useAuth()
  const isOwner = actor === 'owner'
  const [access, setAccess] = useState<ShiftAccess | null>(null)
  const [templates, setTemplates] = useState<ShiftTemplate[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ShiftTemplate | null>(null)
  const [form, setForm] = useState<TemplateForm>(emptyForm)
  const [formError, setFormError] = useState('')
  const [formSaving, setFormSaving] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)

  const allowed = hasModule(MODULE_ID)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      try {
        setAccess(await api.shiftAccess())
      } catch {
        setAccess(null)
      }

      if (!isOwner) {
        setTemplates([])
        setEmployees([])
        return
      }

      const [tpls, emps] = await Promise.all([
        api.listShiftTemplates(),
        api.listEmployees().catch(() => [] as Employee[]),
      ])
      setTemplates(tpls)
      setEmployees(emps.filter((e) => e.is_active))
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('shifts:loadError', { defaultValue: 'Yuklash xatosi' }),
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!allowed) return
    void load()
  }, [allowed, isOwner])

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm())
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (tpl: ShiftTemplate) => {
    setEditing(tpl)
    setForm({
      name: tpl.name,
      start_time: toTimeInput(tpl.start_time),
      end_time: toTimeInput(tpl.end_time),
      is_active: tpl.is_active,
      employee_ids: [...tpl.employee_ids],
    })
    setFormError('')
    setFormOpen(true)
  }

  const toggleEmployee = (id: number) => {
    setForm((prev) => {
      const has = prev.employee_ids.includes(id)
      return {
        ...prev,
        employee_ids: has
          ? prev.employee_ids.filter((x) => x !== id)
          : [...prev.employee_ids, id],
      }
    })
  }

  const onSaveTemplate = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    const name = form.name.trim()
    if (!name) {
      setFormError(t('shifts:nameRequired', { defaultValue: 'Nom kiriting' }))
      return
    }
    if (!form.start_time || !form.end_time) {
      setFormError(t('shifts:timesRequired', { defaultValue: 'Vaqtlarni kiriting' }))
      return
    }
    if (form.start_time === form.end_time) {
      setFormError(t('shifts:timesEqual', { defaultValue: 'Boshlanish va tugash bir xil bo‘lmasin' }))
      return
    }
    setFormSaving(true)
    try {
      if (editing) {
        await api.updateShiftTemplate(editing.id, {
          name,
          start_time: form.start_time,
          end_time: form.end_time,
          is_active: form.is_active,
        })
        await api.setShiftTemplateEmployees(editing.id, form.employee_ids)
      } else {
        await api.createShiftTemplate({
          name,
          start_time: form.start_time,
          end_time: form.end_time,
          is_active: form.is_active,
          employee_ids: form.employee_ids,
        })
      }
      setFormOpen(false)
      await load()
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t('shifts:saveError', { defaultValue: 'Saqlash xatosi' }),
      )
    } finally {
      setFormSaving(false)
    }
  }

  const onDeleteTemplate = async (tpl: ShiftTemplate) => {
    if (
      !window.confirm(
        t('shifts:deleteConfirm', {
          defaultValue: '«{{name}}» shablonini o‘chirishni tasdiqlaysizmi?',
          name: tpl.name,
        }),
      )
    )
      return
    setBusyId(tpl.id)
    try {
      await api.deleteShiftTemplate(tpl.id)
      await load()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t('shifts:deleteError', { defaultValue: 'O‘chirish xatosi' }),
      )
    } finally {
      setBusyId(null)
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title={t('shifts:title', { defaultValue: 'Smena boshqaruvi' })}
      description={t('shifts:description', {
        defaultValue: 'Kunlik smena vaqtlari va xodimlarni biriktirish.',
      })}
      actions={
        isOwner ? (
          <Button type="button" onClick={openCreate}>
            <Plus size={16} />
            {t('shifts:newTemplate', { defaultValue: 'Yangi shablon' })}
          </Button>
        ) : null
      }
    >
      {!isOwner ? (
        <Box title={t('shifts:yourShift', { defaultValue: 'Sizning smena' })}>
          {loading ? (
            <p className="text-sm text-slate-500">{t('common:loading', { defaultValue: 'Yuklanmoqda...' })}</p>
          ) : null}
          {!loading && access && !access.allowed ? (
            <p className="text-sm text-amber-800 dark:text-amber-200">
              {access.reason || t('shifts:notYourWindow', { defaultValue: 'Sizning smena vaqtingiz emas' })}
              {access.local_time
                ? t('shifts:localTimeNow', {
                    defaultValue: ' (hozir {{time}})',
                    time: access.local_time,
                  })
                : ''}
            </p>
          ) : null}
          {!loading && access?.allowed && access.active_template ? (
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {t('shifts:now', { defaultValue: 'Hozir' })}:{' '}
              <span className="font-medium">{access.active_template.name}</span> (
              {formatTimeLabel(access.active_template.start_time)}–
              {formatTimeLabel(access.active_template.end_time)})
            </p>
          ) : null}
          {!loading && access?.allowed && !access.active_template ? (
            <p className="text-sm text-slate-500">
              {t('shifts:windowActive', {
                defaultValue: 'Smena oynangiz faol — kassadan savdo qilishingiz mumkin.',
              })}
            </p>
          ) : null}
        </Box>
      ) : null}

      {isOwner ? (
        <Box title={t('shifts:templates', { defaultValue: 'Smena vaqtlari' })}>
          {loading ? (
            <p className="text-sm text-slate-500">{t('common:loading', { defaultValue: 'Yuklanmoqda...' })}</p>
          ) : null}
          {error ? <p className="text-sm text-rose-600">{error}</p> : null}
          {!loading && templates.length === 0 ? (
            <p className="text-sm text-slate-500">
              {t('shifts:noTemplates', {
                defaultValue: 'Hali shablon yo‘q. Masalan: Ertalab 08:00–13:00, Kechki 13:00–20:00.',
              })}
            </p>
          ) : null}
          {!loading && templates.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {templates.map((tpl) => (
                <li
                  key={tpl.id}
                  className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{tpl.name}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          tpl.is_active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {tpl.is_active
                          ? t('common:active', { defaultValue: 'Faol' })
                          : t('shifts:templateOff', { defaultValue: 'O‘chirilgan' })}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {formatTimeLabel(tpl.start_time)} – {formatTimeLabel(tpl.end_time)}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Users size={12} />
                      {tpl.employees.length === 0
                        ? t('shifts:notAssigned', { defaultValue: 'Xodim biriktirilmagan' })
                        : tpl.employees.map((e) => e.employee_name).join(', ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button type="button" variant="secondary" onClick={() => openEdit(tpl)}>
                      <Pencil size={14} />
                      {t('common:edit', { defaultValue: 'Tahrir' })}
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => void onDeleteTemplate(tpl)}
                      disabled={busyId === tpl.id}
                    >
                      <Trash2 size={14} />
                      {t('common:delete', { defaultValue: 'O‘chirish' })}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </Box>
      ) : null}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editing
            ? t('shifts:editTemplate', { defaultValue: 'Shablonni tahrirlash' })
            : t('shifts:newShiftTime', { defaultValue: 'Yangi smena vaqti' })
        }
        description={t('shifts:newTemplateDesc', {
          defaultValue: 'Kunlik takrorlanuvchi soat oralig‘i va xodimlarni belgilang',
        })}
      >
        <form className="space-y-4" onSubmit={(e) => void onSaveTemplate(e)}>
          <Input
            label={t('common:name', { defaultValue: 'Nomi' })}
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder={t('shifts:placeholderName', { defaultValue: 'Masalan: Ertalabki smena' })}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label={t('shifts:start', { defaultValue: 'Boshlanish' })}
              type="time"
              value={form.start_time}
              onChange={(e) => setForm((p) => ({ ...p, start_time: e.target.value }))}
              required
            />
            <Input
              label={t('shifts:end', { defaultValue: 'Tugash' })}
              type="time"
              value={form.end_time}
              onChange={(e) => setForm((p) => ({ ...p, end_time: e.target.value }))}
              required
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
              className="rounded border-slate-300"
            />
            {t('common:active', { defaultValue: 'Faol' })}
          </label>

          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {t('shifts:employees', { defaultValue: 'Xodimlar' })}
            </p>
            {employees.length === 0 ? (
              <p className="text-xs text-slate-500">
                {t('shifts:noEmployees', { defaultValue: 'Faol xodim topilmadi.' })}
              </p>
            ) : (
              <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
                {employees.map((emp) => (
                  <li key={emp.id}>
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                      <input
                        type="checkbox"
                        checked={form.employee_ids.includes(emp.id)}
                        onChange={() => toggleEmployee(emp.id)}
                        className="rounded border-slate-300"
                      />
                      <span className="text-slate-800 dark:text-slate-200">{emp.name}</span>
                      <span className="text-xs text-slate-400">{emp.phone}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {formError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              {formError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFormOpen(false)}
              disabled={formSaving}
            >
              {t('common:cancel', { defaultValue: 'Bekor' })}
            </Button>
            <Button type="submit" disabled={formSaving}>
              {formSaving
                ? t('common:saving', { defaultValue: 'Saqlanmoqda...' })
                : t('common:save', { defaultValue: 'Saqlash' })}
            </Button>
          </div>
        </form>
      </Modal>
    </PageShell>
  )
}
