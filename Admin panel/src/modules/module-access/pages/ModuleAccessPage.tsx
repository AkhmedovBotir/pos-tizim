import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Keyboard,
  RotateCcw,
  Search,
} from 'lucide-react'
import { PageShell } from '@/shared/ui/PageShell'
import { Button } from '@/shared/ui/Button'
import { Modal } from '@/shared/ui/Modal'
import { api } from '@/shared/lib/api'
import {
  DEFAULT_MODULE_HOTKEYS,
  MODULE_GROUP_META,
  MODULE_GROUPS,
  MODULE_STATUS_LABEL,
  POPULAR_HOTKEY_OPTIONS,
  POS_MODULES,
  moduleStats,
  modulesByGroup,
  type ModuleStatus,
} from '@/shared/lib/posModules'

function StatusBadge({ status }: { status: ModuleStatus }) {
  const meta = MODULE_STATUS_LABEL[status]
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.className}`}
    >
      {meta.label}
    </span>
  )
}

export function ModuleAccessPage() {
  const grouped = modulesByGroup()
  const stats = moduleStats()

  const [hotkeys, setHotkeys] = useState<Record<string, string>>(DEFAULT_MODULE_HOTKEYS)
  const [modalOpen, setModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [feedbackOk, setFeedbackOk] = useState(true)

  useEffect(() => {
    api
      .getModuleHotkeys()
      .then((data) => {
        if (data && Object.keys(data).length > 0) {
          setHotkeys(data)
        }
      })
      .catch((err) => {
        console.warn('Hotkeys fetch error, using defaults:', err)
      })
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setFeedback('')
    try {
      const res = await api.setModuleHotkeys(hotkeys)
      setHotkeys(res)
      setFeedbackOk(true)
      setFeedback('Tezkor tugmalar muvaffaqiyatli saqlandi!')
      setTimeout(() => setFeedback(''), 4000)
    } catch (err) {
      setFeedbackOk(false)
      setFeedback(err instanceof Error ? err.message : 'Saqlashda xatolik yuz berdi')
    } finally {
      setSaving(false)
    }
  }

  const handleReset = () => {
    setHotkeys(DEFAULT_MODULE_HOTKEYS)
    setFeedback('Standart tugmalar tiklandi. Saqlash tugmasini bosing.')
  }

  const handleKeyChange = (moduleId: string, val: string) => {
    const trimmed = val.trim().toUpperCase()
    setHotkeys((prev) => ({
      ...prev,
      // Bo‘sh = defaultni o‘chirish (backendda '' saqlanadi)
      [moduleId]: trimmed,
    }))
  }

  // Conflict detector: find hotkeys assigned to more than 1 module
  const keyUsage: Record<string, string[]> = {}
  Object.entries(hotkeys).forEach(([modId, key]) => {
    if (!key) return
    keyUsage[key] = keyUsage[key] || []
    keyUsage[key].push(modId)
  })

  const filteredModules = POS_MODULES.filter(
    (m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.id.includes(searchQuery) ||
      (hotkeys[m.id] && hotkeys[m.id].toLowerCase().includes(searchQuery.toLowerCase())),
  )

  return (
    <PageShell
      title="Modullar va Tezkor tugmalar"
      description="Bo‘limlar ro‘yxati, holati va kassa tizimi uchun tezkor tugmalar (Hotkeys) sozlamalari."
      actions={
        <Button
          variant="secondary"
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2"
        >
          <Keyboard size={16} />
          Tezkor tugmalarni sozlash
        </Button>
      }
    >
      <div className="space-y-8">
        {feedback ? (
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm font-medium ${
              feedbackOk
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback('')}
              className="text-xs text-emerald-600 hover:underline"
            >
              Yopish
            </button>
          </div>
        ) : null}

        {/* Summary */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3">
            <div className="flex items-center gap-2 text-emerald-800">
              <CheckCircle2 size={18} />
              <span className="text-xs font-semibold uppercase tracking-wide">Tayyor</span>
            </div>
            <p className="mt-1 text-2xl font-semibold text-emerald-900">{stats.done}</p>
            <p className="text-xs text-emerald-700/80">Store panelda ishlaydi</p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3">
            <div className="flex items-center gap-2 text-amber-900">
              <CircleDashed size={18} />
              <span className="text-xs font-semibold uppercase tracking-wide">Qisman</span>
            </div>
            <p className="mt-1 text-2xl font-semibold text-amber-950">{stats.partial}</p>
            <p className="text-xs text-amber-800/80">Asosiy bor, ba’zi qism stub</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2 text-slate-600">
              <Clock3 size={18} />
              <span className="text-xs font-semibold uppercase tracking-wide">Rejada</span>
            </div>
            <p className="mt-1 text-2xl font-semibold text-slate-800">{stats.pending}</p>
            <p className="text-xs text-slate-500">
              Jami {stats.total} dan {stats.pending} ta
            </p>
          </div>
        </div>

        {MODULE_GROUPS.map((group) => {
          const meta = MODULE_GROUP_META[group]
          const mods = grouped[group]
          const doneInGroup = mods.filter((m) => m.status === 'done').length

          return (
            <section key={group} className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
                    {meta.title}
                  </h2>
                  <p className="mt-1 max-w-2xl text-sm text-slate-500">{meta.blurb}</p>
                </div>
                <p className="text-xs text-slate-400">
                  {doneInGroup}/{mods.length} tayyor
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {mods.map((mod) => {
                  const Icon = mod.icon
                  const muted = mod.status === 'pending'
                  const key = hotkeys[mod.id]
                  const hasConflict = key && keyUsage[key]?.length > 1

                  return (
                    <article
                      key={mod.id}
                      className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs transition ${
                        muted
                          ? 'border-slate-100 opacity-90'
                          : 'border-slate-200 hover:border-emerald-200'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                            mod.status === 'done'
                              ? 'bg-emerald-100 text-emerald-700'
                              : mod.status === 'partial'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <Icon size={20} strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] text-slate-400">
                              #{mod.id}
                            </span>
                            <StatusBadge status={mod.status} />
                          </div>
                          <h3 className="mt-1 text-sm font-semibold text-slate-900">
                            {mod.name}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
                            {mod.description}
                          </p>
                          {mod.path ? (
                            <p className="mt-1.5 font-mono text-[10px] text-slate-400">
                              Store: {mod.path}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-400">Tezkor tugma:</span>
                          {key ? (
                            <kbd
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold shadow-2xs ${
                                hasConflict
                                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                                  : 'border-slate-200 bg-slate-50 text-slate-800'
                              }`}
                            >
                              {key}
                            </kbd>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                          {hasConflict ? (
                            <span title="Takrorlangan tugma" className="text-amber-500">
                              <AlertTriangle size={13} />
                            </span>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => setModalOpen(true)}
                          className="text-xs font-medium text-emerald-600 hover:text-emerald-700 hover:underline"
                        >
                          O‘zgartirish
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>

      {/* Hotkeys Configuration Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Modullar uchun tezkor tugmalar (Hotkeys)"
        description="Har bir modulga kassa panelida klaviatura orqali tezkor o‘tish tugmasini biriktiring."
        size="xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Modul nomi yoki tugma bo‘yicha qidiruv..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <Button variant="secondary" onClick={handleReset} className="flex items-center gap-1.5 text-xs py-1.5 px-3">
              <RotateCcw size={14} />
              Standartga qaytarish
            </Button>
          </div>

          <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {filteredModules.map((mod) => {
              const Icon = mod.icon
              const currentKey = hotkeys[mod.id] || ''
              const conflictList = currentKey ? keyUsage[currentKey] || [] : []
              const hasConflict = conflictList.length > 1

              return (
                <div
                  key={mod.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-2.5 transition hover:bg-slate-50"
                >
                  <div className="flex min-w-[220px] flex-1 items-center gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white border border-slate-200 text-slate-700">
                      <Icon size={16} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-slate-400">#{mod.id}</span>
                        <p className="truncate text-xs font-semibold text-slate-900">{mod.name}</p>
                      </div>
                      <p className="text-[10px] text-slate-400">{mod.group}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={POPULAR_HOTKEY_OPTIONS.includes(currentKey) ? currentKey : currentKey ? '__custom__' : ''}
                      onChange={(e) => {
                        const val = e.target.value
                        if (val !== '__custom__') {
                          handleKeyChange(mod.id, val)
                        }
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="">(Biriktirilmagan)</option>
                      <optgroup label="Standart F-tugmalar">
                        {POPULAR_HOTKEY_OPTIONS.filter((k) => k.startsWith('F')).map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Alt kombinatsiyalari">
                        {POPULAR_HOTKEY_OPTIONS.filter((k) => k.startsWith('Alt')).map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </optgroup>
                      {!POPULAR_HOTKEY_OPTIONS.includes(currentKey) && currentKey ? (
                        <option value="__custom__">Boshqa: {currentKey}</option>
                      ) : null}
                    </select>

                    <input
                      type="text"
                      placeholder="Custom (masalan: F1)"
                      value={currentKey}
                      onChange={(e) => handleKeyChange(mod.id, e.target.value)}
                      className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center font-mono text-xs font-bold text-slate-800 uppercase focus:border-emerald-500 focus:outline-none"
                    />

                    {currentKey ? (
                      <button
                        type="button"
                        onClick={() => handleKeyChange(mod.id, '')}
                        title="Tugmani olib tashlash"
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                      >
                        ×
                      </button>
                    ) : null}
                  </div>

                  {hasConflict ? (
                    <div className="w-full flex items-center gap-1.5 text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded-md border border-amber-200">
                      <AlertTriangle size={12} className="shrink-0" />
                      <span>
                        Tugma <b>{currentKey}</b> boshqa modulda ham biriktirilgan ({conflictList.filter((id) => id !== mod.id).map((id) => `#${id}`).join(', ')})
                      </span>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <p className="text-[11px] text-slate-500">
              Store panelda xodimga faqat ruxsati ochilgan modullardagina bu tugmalar ishlaydi.
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Yopish
              </Button>
              <Button onClick={handleSave} disabled={saving} className="flex items-center gap-1.5">
                <Check size={16} />
                {saving ? 'Saqlanmoqda...' : 'Saqlash'}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </PageShell>
  )
}
