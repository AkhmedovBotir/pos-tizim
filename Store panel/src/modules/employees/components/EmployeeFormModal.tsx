import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { api, type Employee, type RoleOption } from '@/shared/lib/api'
import { getGrantedModules, groupModules, type ModuleGroup } from '@/shared/lib/posModules'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { PhoneInput } from '@/shared/ui/PhoneInput'
import { Select } from '@/shared/ui/Select'

type EmployeeFormModalProps = {
  open: boolean
  employee: Employee | null
  roles: RoleOption[]
  storeModules: string[]
  onClose: () => void
  onSaved: () => void
}

const GROUP_ORDER: ModuleGroup[] = ['Operatsion', 'Moliya', 'Kengaytirish', 'AI']

export function EmployeeFormModal({
  open,
  employee,
  roles,
  storeModules,
  onClose,
  onSaved,
}: EmployeeFormModalProps) {
  const isEdit = Boolean(employee)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [roleId, setRoleId] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [isActive, setIsActive] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const available = useMemo(() => getGrantedModules(storeModules), [storeModules])
  const grouped = useMemo(() => groupModules(available), [available])

  useEffect(() => {
    if (!open) return
    setError('')
    setPassword('')
    if (employee) {
      setName(employee.name)
      setPhone(employee.phone)
      setRoleId(String(employee.role_id))
      setIsActive(employee.is_active)
      const allowed = new Set(storeModules)
      setSelected(new Set((employee.modules ?? []).filter((id) => allowed.has(id))))
    } else {
      setName('')
      setPhone('')
      setRoleId(roles[0] ? String(roles[0].id) : '')
      setIsActive(true)
      setSelected(new Set())
    }
  }, [open, employee, roles, storeModules])

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!roleId) {
      setError('Rol tanlang')
      return
    }
    setSaving(true)
    try {
      const role_id = Number(roleId)
      const modules = Array.from(selected).sort()
      if (isEdit && employee) {
        await api.updateEmployee(employee.id, {
          name,
          phone,
          role_id,
          modules,
          is_active: isActive,
          ...(password ? { password } : {}),
        })
      } else {
        if (!password) throw new Error('Parol majburiy')
        await api.createEmployee({ name, phone, password, role_id, modules })
      }
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const roleOptions = [
    { value: '', label: roles.length ? 'Rol tanlang' : 'Faol rol yo‘q' },
    ...roles.map((r) => ({ value: String(r.id), label: r.name })),
  ]

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Xodimni tahrirlash' : 'Yangi xodim'}
      description="Ism, telefon, parol, rol va modul ruxsatlari"
    >
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <Input label="Ism" value={name} onChange={(e) => setName(e.target.value)} required />
        <PhoneInput
          label="Telefon"
          value={phone}
          onChange={setPhone}
          required
        />
        <Input
          label={isEdit ? 'Yangi parol (ixtiyoriy)' : 'Parol'}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required={!isEdit}
          minLength={isEdit ? undefined : 6}
        />
        <Select
          label="Rol"
          value={roleId}
          onChange={(e) => setRoleId(e.target.value)}
          options={roleOptions}
          required
        />

        {isEdit ? (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Faol
          </label>
        ) : null}

        <div className="space-y-3 rounded-xl border border-slate-100 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Modul ruxsatlari
            </p>
            <p className="text-xs text-slate-500">{selected.size} / {available.length}</p>
          </div>

          {available.length === 0 ? (
            <p className="text-sm text-amber-800">
              Do‘konda ochiq modul yo‘q. Admin panelda modul ruxsatini oching.
            </p>
          ) : (
            <div className="max-h-[36vh] space-y-4 overflow-y-auto pr-1">
              {GROUP_ORDER.map((group) => {
                const mods = grouped[group] ?? []
                if (!mods.length) return null
                return (
                  <section key={group} className="space-y-2">
                    <h3 className="text-xs font-medium text-slate-500">{group}</h3>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {mods.map((mod) => {
                        const isOn = selected.has(mod.id)
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => toggle(mod.id)}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${
                              isOn
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="font-medium">{mod.name}</span>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                isOn ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {isOn ? 'Bor' : 'Yo‘q'}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </section>
                )
              })}
            </div>
          )}
        </div>

        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Bekor qilish
          </Button>
          <Button type="submit" disabled={saving || !roles.length}>
            {saving ? 'Saqlanmoqda...' : 'Saqlash'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
