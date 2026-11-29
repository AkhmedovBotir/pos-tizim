import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { changeAppLocale } from '@/shared/i18n'
import {
  LOCALES,
  LOCALE_LABELS,
  LOCALE_SHORT,
  normalizeLocale,
  type AppLocale,
} from '@/shared/i18n/locales'

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { i18n, t } = useTranslation('common')
  const current = normalizeLocale(i18n.language)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const pick = (lng: AppLocale) => {
    setOpen(false)
    if (lng !== current) void changeAppLocale(lng)
  }

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        aria-label={t('language')}
        title={t('language')}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
      >
        <Languages size={14} className="text-slate-400" aria-hidden />
        <span>{LOCALE_SHORT[current]}</span>
        {!compact ? (
          <span className="hidden text-slate-400 sm:inline">{LOCALE_LABELS[current]}</span>
        ) : null}
        <ChevronDown
          size={14}
          className={`text-slate-400 transition ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>

      {open ? (
        <ul
          id={menuId}
          role="listbox"
          aria-label={t('language')}
          className="absolute right-0 z-50 mt-1 min-w-[9.5rem] overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          {LOCALES.map((lng) => {
            const active = current === lng
            return (
              <li key={lng} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => pick(lng as AppLocale)}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition ${
                    active
                      ? 'bg-emerald-50 font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className="w-7 text-[11px] font-bold text-slate-400">
                    {LOCALE_SHORT[lng]}
                  </span>
                  <span className="flex-1">{LOCALE_LABELS[lng]}</span>
                  {active ? <Check size={14} className="text-emerald-600" aria-hidden /> : null}
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
