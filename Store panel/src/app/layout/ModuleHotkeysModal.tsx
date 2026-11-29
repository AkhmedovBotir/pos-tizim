import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  X,
  Keyboard,
  Search,
  CheckCircle2,
  Lock,
  ArrowRight,
} from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import {
  POS_MODULES,
  getModuleHotkey,
  groupModules,
  type ModuleGroup,
} from '@/shared/lib/posModules'

type Props = {
  open: boolean
  onClose: () => void
}

const GROUP_ORDER: ModuleGroup[] = ['Operatsion', 'Moliya', 'Kengaytirish', 'AI']

export function ModuleHotkeysModal({ open, onClose }: Props) {
  const { t } = useTranslation(['layout', 'nav', 'common'])
  const navigate = useNavigate()
  const { moduleHotkeys, hasModule } = useAuth()
  const [filter, setFilter] = useState('')
  const moduleLabel = (id: string, fallback: string) =>
    t(`nav:module.${id}`, { defaultValue: fallback })
  const groupLabel = (group: ModuleGroup) =>
    t(`layout:groups.${group}`, { defaultValue: group })

  if (!open) return null

  const filtered = POS_MODULES.filter((m) => {
    const hotkey = getModuleHotkey(m.id, moduleHotkeys)
    const label = moduleLabel(m.id, m.name)
    const gLabel = groupLabel(m.group)
    const q = filter.toLowerCase()
    const matchesQuery =
      label.toLowerCase().includes(q) ||
      gLabel.toLowerCase().includes(q) ||
      m.name.toLowerCase().includes(q) ||
      (hotkey && hotkey.toLowerCase().includes(q))
    return matchesQuery
  })

  const grouped = groupModules(filtered)

  const handleSelectModule = (path: string, permitted: boolean) => {
    if (!permitted) return
    navigate(path)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/10 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Keyboard size={20} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {t('layout:hotkeysModalTitle', { defaultValue: 'Tezkor tugmalar (Hotkeys)' })}
              </h2>
              <p className="text-xs text-slate-500">
                {t('layout:hotkeysModalHint', {
                  defaultValue: 'Klaviaturadan tugmani bosib darhol kerakli modulga o‘ting',
                })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-slate-100 px-5 py-2.5">
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t('layout:hotkeysSearch', {
                defaultValue: 'Modul nomi yoki tugma bo‘yicha qidirish (masalan: F1, Savdo)...',
              })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-1.5 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-hidden"
              autoFocus
            />
          </div>
        </div>

        {/* Modules List */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-4">
          {GROUP_ORDER.map((group) => {
            const list = grouped[group] ?? []
            if (list.length === 0) return null

            return (
              <div key={group} className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {groupLabel(group)}
                </p>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-white">
                  {list.map((mod) => {
                    const hotkey = getModuleHotkey(mod.id, moduleHotkeys)
                    const permitted = hasModule(mod.id)
                    const Icon = mod.icon

                    return (
                      <div
                        key={mod.id}
                        onClick={() => handleSelectModule(mod.path, permitted)}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors ${
                          permitted
                            ? 'cursor-pointer hover:bg-teal-50/50'
                            : 'cursor-not-allowed opacity-60 bg-slate-50/40'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              permitted
                                ? 'bg-teal-100/60 text-teal-800'
                                : 'bg-slate-200/60 text-slate-500'
                            }`}
                          >
                            <Icon size={16} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-slate-800">
                                {moduleLabel(mod.id, mod.name)}
                              </span>
                              {permitted ? (
                                <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.2 text-[10px] font-semibold text-emerald-700">
                                  <CheckCircle2 size={11} />{' '}
                                  {t('layout:moduleOpen', { defaultValue: 'Ochiq' })}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 rounded bg-rose-50 px-1.5 py-0.2 text-[10px] font-semibold text-rose-700">
                                  <Lock size={11} />{' '}
                                  {t('layout:moduleDenied', { defaultValue: 'Ruxsat yo‘q' })}
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-slate-400">{mod.path}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {hotkey ? (
                            <kbd className="inline-flex min-w-[36px] items-center justify-center rounded-md border border-slate-300 bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-700 shadow-xs">
                              {hotkey}
                            </kbd>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Tugma yo‘q</span>
                          )}
                          {permitted ? (
                            <ArrowRight size={14} className="text-slate-400" />
                          ) : null}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-500">
          <span>
            💡 <b>Maslahat:</b> Admin panel &rarr; <i>Modullarga ruxsat</i> sahifasida tugmalarni o‘zgartirishingiz mumkin.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-100"
          >
            Yopish (Esc)
          </button>
        </div>
      </div>
    </div>
  )
}
