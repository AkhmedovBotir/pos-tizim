import { useEffect, useState } from 'react'
import { api, type Tenant } from '@/shared/lib/api'
import {
  MODULE_GROUP_META,
  MODULE_GROUPS,
  MODULE_STATUS_LABEL,
  modulesByGroup,
} from '@/shared/lib/posModules'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'

type TenantModulesModalProps = {
  open: boolean
  tenant: Tenant | null
  onClose: () => void
  onSaved: () => void
}

export function TenantModulesModal({ open, tenant, onClose, onSaved }: TenantModulesModalProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const grouped = modulesByGroup()

  useEffect(() => {
    if (!open || !tenant) return
    setError('')
    setSelected(new Set(tenant.modules ?? []))
  }, [open, tenant])

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const onSave = async () => {
    if (!tenant) return
    setError('')
    setSaving(true)
    try {
      await api.setTenantModules(tenant.id, Array.from(selected).sort())
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Modul ruxsatlari"
      description={tenant ? `${tenant.name} — ochiq modullarni belgilang` : undefined}
    >
      <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
        {MODULE_GROUPS.map((group) => (
          <section key={group} className="space-y-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                {MODULE_GROUP_META[group].title}
              </h3>
              <p className="text-[11px] text-slate-400">{MODULE_GROUP_META[group].blurb}</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {grouped[group].map((mod) => {
                const isOn = selected.has(mod.id)
                const Icon = mod.icon
                const st = MODULE_STATUS_LABEL[mod.status]
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => toggle(mod.id)}
                    className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                      isOn
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                        isOn ? 'bg-emerald-200/80 text-emerald-800' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium leading-snug">{mod.name}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${st.className}`}
                        >
                          {st.label}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                        {mod.description}
                      </span>
                    </span>
                    <span
                      className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        isOn ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {isOn ? 'Ochiq' : 'Yopiq'}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      {error ? (
        <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      ) : null}

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">{selected.size} ta modul ochiq</p>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Bekor
          </Button>
          <Button type="button" onClick={() => void onSave()} disabled={saving}>
            {saving ? 'Saqlanmoqda...' : 'Saqlash'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
