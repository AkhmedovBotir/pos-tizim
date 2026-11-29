import { useState } from 'react'
import { Check, Copy, Keyboard, LogOut, Menu, Wifi, WifiOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/shared/auth/AuthContext'
import { useOffline } from '@/shared/offline/OfflineContext'
import { Button } from '@/shared/ui/Button'
import { detectPlatform } from '@/shared/lib/platform'
import { BranchSwitcher } from '@/modules/branches/components/BranchSwitcher'
import { ThemeToggle } from '@/shared/theme/ThemeContext'
import { LanguageSwitcher } from '@/shared/ui/LanguageSwitcher'

export function TopNav({
  onMenuClick,
  onOpenHotkeys,
}: {
  onMenuClick: () => void
  onOpenHotkeys?: () => void
}) {
  const { t } = useTranslation(['layout', 'common'])
  const { tenant, employee, actor, activeBranch, multiBranchEnabled, hasModule, logout } =
    useAuth()
  const { online, pending } = useOffline()
  const platform = detectPlatform()
  const [copiedCode, setCopiedCode] = useState(false)
  const title = actor === 'employee' && employee ? employee.name : tenant?.name
  const subtitle =
    actor === 'employee' && employee
      ? `${employee.role_name} · ${employee.phone}`
      : tenant?.phone
  const storeCode = (tenant?.store_code || '').trim().toUpperCase()

  const copyStoreCode = async () => {
    if (!storeCode) return
    try {
      await navigator.clipboard.writeText(storeCode)
      setCopiedCode(true)
      window.setTimeout(() => setCopiedCode(false), 1600)
    } catch {
      /* ignore */
    }
  }

  return (
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 md:hidden"
          onClick={onMenuClick}
          aria-label={t('layout:menu')}
        >
          <Menu size={18} />
        </button>
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t('layout:storePanel')}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tenant?.city}
            {multiBranchEnabled && activeBranch ? ` · ${activeBranch.name}` : null}
            {' · '}
            <span className="text-teal-700 dark:text-teal-400">{platform}</span>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        {hasModule('20') ? (
          <Link
            to="/offline"
            title={online ? t('common:online') : t('common:offline')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium ${
              online
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
            }`}
          >
            {online ? <Wifi size={14} /> : <WifiOff size={14} />}
            <span className="hidden xs:inline">
              {online ? t('common:online') : t('common:offline')}
            </span>
            {pending > 0 ? (
              <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] dark:bg-slate-800 dark:text-slate-200">{pending}</span>
            ) : null}
          </Link>
        ) : null}

        <button
          type="button"
          onClick={onOpenHotkeys}
          title={t('layout:hotkeysTitle')}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors shadow-2xs"
        >
          <Keyboard size={14} className="text-slate-500 dark:text-slate-400" />
          <span>{t('layout:buttons')}</span>
          <kbd className="rounded bg-slate-100 px-1 font-mono text-[10px] text-slate-500 border border-slate-200 dark:border-slate-700 dark:bg-slate-700 dark:text-slate-300">
            ?
          </kbd>
        </button>

        <LanguageSwitcher />
        <ThemeToggle />

        <BranchSwitcher />

        {storeCode ? (
          <button
            type="button"
            onClick={() => void copyStoreCode()}
            title="Do‘kon ID — nusxa olish"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-left shadow-2xs transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:hover:bg-teal-900/40"
          >
            <span className="text-[10px] font-semibold uppercase tracking-wide text-teal-700/80 dark:text-teal-300/80">
              Do‘kon ID
            </span>
            <span className="font-mono text-sm font-bold tracking-[0.14em] text-teal-900 dark:text-teal-100">
              {storeCode}
            </span>
            {copiedCode ? (
              <Check size={14} className="text-teal-600" />
            ) : (
              <Copy size={14} className="text-teal-600/80" />
            )}
          </button>
        ) : null}

        <div className="hidden text-right md:block">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{title}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>

        <Button variant="secondary" onClick={logout} className="shrink-0">
          <LogOut size={16} />
          <span className="hidden sm:inline">{t('common:logout')}</span>
        </Button>
      </div>
    </header>
  )
}
