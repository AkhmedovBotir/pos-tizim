import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  LayoutDashboard,
  Building2,
  FolderTree,
  Package,
  Puzzle,
  Settings,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'

const nav = [
  { to: '/', labelKey: 'dashboard', icon: LayoutDashboard, end: true },
  { to: '/admins', labelKey: 'admins', icon: Users, end: false },
  { to: '/tenants', labelKey: 'tenants', icon: Building2, end: false },
  { to: '/categories', labelKey: 'categories', icon: FolderTree, end: false },
  { to: '/products', labelKey: 'products', icon: Package, end: false },
  { to: '/modules', labelKey: 'modules', icon: Puzzle, end: false },
  { to: '/settings', labelKey: 'settings', icon: Settings, end: false },
] as const

const NAV_DEFAULTS: Record<(typeof nav)[number]['labelKey'], string> = {
  dashboard: 'Dashboard',
  admins: 'Adminlar',
  tenants: 'Do‘konlar',
  categories: 'Kategoriyalar',
  products: 'Mahsulotlar',
  modules: 'Modullar',
  settings: 'Sozlamalar',
}

type SidebarProps = {
  open: boolean
  onToggle: () => void
}

export function Sidebar({ open, onToggle }: SidebarProps) {
  const { t: tNav } = useTranslation('nav')
  const { t: tAuth } = useTranslation('auth')
  const { admin } = useAuth()

  return (
    <aside
      className={`flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white transition-all duration-200 dark:border-slate-800 dark:bg-slate-900 ${
        open ? 'w-64' : 'w-[72px]'
      }`}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-4 py-4 dark:border-slate-800">
        {open ? (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">
              {tAuth('posAdmin', { defaultValue: 'POS Admin' })}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {tAuth('platformPanel', { defaultValue: 'Platform Panel' })}
            </p>
          </div>
        ) : (
          <span className="mx-auto grid h-9 w-9 place-items-center rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-xs">
            P
          </span>
        )}
        <button
          type="button"
          onClick={onToggle}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label={
            open
              ? tAuth('sidebarClose', { defaultValue: 'Sidebar yopish' })
              : tAuth('sidebarOpen', { defaultValue: 'Sidebar ochish' })
          }
        >
          {open ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
        </button>
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3">
        {nav.map((item) => {
          const Icon = item.icon
          const label = tNav(item.labelKey, { defaultValue: NAV_DEFAULTS[item.labelKey] })
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                } ${open ? '' : 'justify-center'}`
              }
            >
              <Icon size={18} className="shrink-0" />
              {open ? label : null}
            </NavLink>
          )
        })}
      </nav>

      {open ? (
        <div className="shrink-0 border-t border-slate-100 p-4 dark:border-slate-800">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{admin?.name}</p>
          <p className="text-xs text-teal-700 dark:text-teal-400">{admin?.phone}</p>
        </div>
      ) : null}
    </aside>
  )
}