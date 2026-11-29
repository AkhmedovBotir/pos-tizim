import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import {
  Brain,
  Briefcase,
  ChevronDown,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Puzzle,
  Settings,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import {
  getGrantedModules,
  getModuleHotkey,
  groupModules,
  type ModuleGroup,
  type PosModule,
} from '@/shared/lib/posModules'

type SidebarProps = {
  open: boolean
  onToggle: () => void
  onNavigate?: () => void
}

const GROUP_ORDER: ModuleGroup[] = ['Operatsion', 'Moliya', 'Kengaytirish', 'AI']

const GROUP_META: Record<ModuleGroup, { labelKey: string; icon: LucideIcon }> = {
  Operatsion: { labelKey: 'groups.Operatsion', icon: Briefcase },
  Moliya: { labelKey: 'groups.Moliya', icon: Wallet },
  Kengaytirish: { labelKey: 'groups.Kengaytirish', icon: Puzzle },
  AI: { labelKey: 'groups.AI', icon: Brain },
}

function isModuleActive(pathname: string, modPath: string): boolean {
  if (modPath === '/') return pathname === '/'
  return pathname === modPath || pathname.startsWith(`${modPath}/`)
}

export function Sidebar({ open, onToggle, onNavigate }: SidebarProps) {
  const { t } = useTranslation(['layout', 'nav', 'common'])
  const { tenant, employee, actor, modules, moduleHotkeys } = useAuth()
  const { pathname } = useLocation()
  const granted = getGrantedModules(modules)
  const grouped = groupModules(granted)
  const moduleLabel = (id: string, fallback: string) => t(`nav:module.${id}`, { defaultValue: fallback })
  const groupLabel = (group: ModuleGroup) =>
    t(`layout:${GROUP_META[group].labelKey}`, { defaultValue: group })

  const visibleGroups = GROUP_ORDER.filter((g) => (grouped[g]?.length ?? 0) > 0)

  const findActiveGroup = (): ModuleGroup | null => {
    for (const group of visibleGroups) {
      const list = grouped[group] ?? []
      if (list.some((mod) => isModuleActive(pathname, mod.path))) {
        return group
      }
    }
    return null
  }

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const active = findActiveGroup() ?? visibleGroups[0] ?? 'Operatsion'
    return { [active]: true }
  })

  useEffect(() => {
    const active = findActiveGroup()
    if (active) {
      setExpandedGroups((prev) => (prev[active] ? prev : { ...prev, [active]: true }))
    }
  }, [pathname, modules])

  const toggleGroup = (group: ModuleGroup) => {
    if (!open) {
      onToggle()
      setExpandedGroups((prev) => ({ ...prev, [group]: true }))
      return
    }
    setExpandedGroups((prev) => ({
      ...prev,
      [group]: !prev[group],
    }))
  }

  return (
    <aside
      className={`flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white transition-all duration-200 dark:border-slate-800 dark:bg-slate-900 ${
        open ? 'w-64' : 'w-[72px]'
      }`}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-4 py-4 dark:border-slate-800">
        {open ? (
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">
              POS Store
            </p>
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{tenant?.name}</p>
          </div>
        ) : (
          <span className="mx-auto grid h-9 w-9 place-items-center rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-xs">
            S
          </span>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-label={open ? "Sidebar yopish" : "Sidebar ochish"}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          {open ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
        </button>
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overscroll-contain p-3">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
            } ${open ? '' : 'justify-center'}`
          }
        >
          <LayoutDashboard size={18} className="shrink-0" />
          {open ? 'Dashboard' : null}
        </NavLink>

        {visibleGroups.map((group) => {
          const list: PosModule[] = grouped[group] ?? []
          const meta = GROUP_META[group]
          const GroupIcon = meta.icon
          const isExpanded = Boolean(expandedGroups[group])
          const hasActiveChild = list.some((mod) => isModuleActive(pathname, mod.path))

          return (
            <div key={group} className="rounded-xl">
              <button
                type="button"
                onClick={() => toggleGroup(group)}
                title={groupLabel(group)}
                aria-expanded={isExpanded}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                  hasActiveChild
                    ? 'bg-emerald-50/70 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : isExpanded && open
                      ? 'bg-slate-100/80 text-slate-800 dark:bg-slate-800/60 dark:text-slate-200'
                      : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                } ${open ? '' : 'justify-center'}`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <GroupIcon
                    size={18}
                    className={`shrink-0 ${
                      hasActiveChild ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                  {open ? (
                    <span className="line-clamp-2 break-words leading-snug">{groupLabel(group)}</span>
                  ) : null}
                </span>
                {open ? (
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                        hasActiveChild
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {list.length}
                    </span>
                    <ChevronDown
                      size={16}
                      className={`text-slate-400 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180 text-slate-600 dark:text-slate-300' : ''
                      }`}
                    />
                  </span>
                ) : null}
              </button>

              <AnimatePresence initial={false}>
                {(open ? isExpanded : true) ? (
                  <motion.div
                    initial={open ? { height: 0, opacity: 0 } : false}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <div
                      className={
                        open
                          ? 'mt-1 ml-4 flex flex-col gap-0.5 border-l border-slate-200 pl-2.5 dark:border-slate-800'
                          : 'mt-1 flex flex-col gap-1'
                      }
                    >
                      {list.map((mod) => {
                        const Icon = mod.icon
                        const hotkey = getModuleHotkey(mod.id, moduleHotkeys)
                        return (
                          <NavLink
                            key={mod.id}
                            to={mod.path}
                            onClick={() => onNavigate?.()}
                            title={`${moduleLabel(mod.id, mod.name)}${hotkey ? ` (${hotkey})` : ''}`}
                            className={({ isActive }) =>
                              `flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                                isActive
                                  ? 'bg-emerald-50 font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                              } ${open ? '' : 'justify-center px-3'}`
                            }
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon size={16} className="shrink-0" />
                              {open ? (
                                <span className="line-clamp-2 break-words leading-snug">
                                  {moduleLabel(mod.id, mod.name)}
                                </span>
                              ) : null}
                            </span>
                            {open && hotkey ? (
                              <kbd className="shrink-0 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 shadow-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {hotkey}
                              </kbd>
                            ) : null}
                          </NavLink>
                        )
                      })}
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          )
        })}
      </nav>

      <div className="shrink-0 border-t border-slate-100 dark:border-slate-800">
        <div className="p-3">
          <NavLink
            to="/settings"
            onClick={() => onNavigate?.()}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
              } ${open ? '' : 'justify-center'}`
            }
          >
            <Settings size={18} />
            {open ? 'Sozlamalar' : null}
          </NavLink>
        </div>
        {open ? (
          <div className="border-t border-slate-100 p-4 dark:border-slate-800">
            {actor === 'employee' && employee ? (
              <>
                <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">{employee.name}</p>
                <p className="truncate text-xs text-emerald-700 dark:text-emerald-400">{employee.role_name}</p>
              </>
            ) : (
              <>
                <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">{tenant?.name}</p>
                <p className="truncate text-xs text-teal-700 dark:text-teal-400">Do‘kon egasi</p>
              </>
            )}
          </div>
        ) : null}
      </div>
    </aside>
  )
}
