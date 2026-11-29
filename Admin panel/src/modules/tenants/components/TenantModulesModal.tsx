import { useEffect, useState } from 'react'
import { api, type Tenant } from '@/shared/lib/api'
import {
  MODULE_GROUP_META,
  MODULE_GROUPS,
  MODULE_STATUS_LABEL,
  moduleById,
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
    // Rejada (pending) modullarni do‘konga bermaymiz
    const ids = (tenant.modules ?? []).filter((id) => moduleById(id)?.status !== 'pending')
    setSelected(new Set(ids))
  }, [open, tenant])

  const toggle = (id: string) => {
    if (moduleById(id)?.status === 'pending') return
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
      const ids = Array.from(selected)
        .filter((id) => moduleById(id)?.status !== 'pending')
        .sort()
      await api.setTenantModules(tenant.id, ids)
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
              <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                {MODULE_GROUP_META[group].title}
              </h3>
              <p className="text-[11px] text-slate-400 dark:text-[var(--color-muted)]">
                {MODULE_GROUP_META[group].blurb}
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {grouped[group].map((mod) => {
                const isOn = selected.has(mod.id)
                const Icon = mod.icon
                const st = MODULE_STATUS_LABEL[mod.status]
                const plannedOnly = mod.status === 'pending'
                return (
                  <button
                    key={mod.id}
                    type="button"
                    disabled={plannedOnly}
                    title={plannedOnly ? 'Hali rejada — do‘konga berib bo‘lmaydi' : undefined}
                    onClick={() => {
                      if (!plannedOnly) toggle(mod.id)
                    }}
                    className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                      plannedOnly
                        ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 opacity-80 dark:border-[var(--color-border)] dark:bg-[var(--color-surface-elevated)] dark:text-slate-500'
                        : isOn
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/50 dark:bg-emerald-500/15 dark:text-emerald-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[var(--color-border)] dark:bg-[var(--color-surface-elevated)] dark:text-slate-200 dark:hover:bg-[var(--color-surface-hover)]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                        isOn
                          ? 'bg-emerald-200/80 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-[var(--color-surface-hover)] dark:text-slate-400'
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
                      <span className="mt-0.5 block text-[11px] leading-snug text-slate-500 dark:text-[var(--color-muted)]">
                        {mod.description}
                      </span>
                    </span>
                    <span
                      className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        plannedOnly
                          ? 'bg-slate-200 text-slate-500 dark:bg-[var(--color-surface-hover)] dark:text-slate-400'
                          : isOn
                            ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-white'
                            : 'bg-slate-100 text-slate-500 dark:bg-[var(--color-surface-hover)] dark:text-slate-400'
                      }`}
                    >
                      {plannedOnly ? 'Rejada' : isOn ? 'Ochiq' : 'Yopiq'}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      {error ? (
        <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-[var(--color-border)]">
        <p className="text-xs text-slate-500 dark:text-[var(--color-muted)]">{selected.size} ta modul ochiq</p>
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
