import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import {
  api,
  getToken,
  setActiveBranchId,
  setToken,
  type BranchSession,
  type StoreActor,
  type StoreEmployeeSession,
  type StoreSession,
  type StoreTenant,
} from '@/shared/lib/api'
import {
  cacheSession,
  isBrowserOnline,
  loadCachedSession,
  setOfflineModuleEnabled,
} from '@/shared/lib/offline'
import {
  DEFAULT_MODULE_HOTKEYS,
  normalizeModuleId,
  normalizeModuleIds,
} from '@/shared/lib/posModules'

type AuthContextValue = {
  session: StoreSession | null
  tenant: StoreTenant | null
  employee: StoreEmployeeSession | null
  actor: StoreActor | null
  /** Menyu / sahifa uchun ochiq modullar */
  modules: string[]
  /** Modullarga biriktirilgan tezkor tugmalar */
  moduleHotkeys: Record<string, string>
  multiBranchEnabled: boolean
  branches: BranchSession[]
  activeBranch: BranchSession | null
  loading: boolean
  login: (phone: string, password: string) => Promise<void>
  logout: () => void
  refreshMe: () => Promise<void>
  setActiveBranch: (branchId: number) => Promise<void>
  hasModule: (moduleId: string) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

function applySession(
  data: StoreSession,
  setSession: (s: StoreSession | null) => void,
) {
  const active = data.active_branch ?? null
  if (active?.id) {
    setActiveBranchId(active.id)
  } else if (!data.multi_branch_enabled) {
    setActiveBranchId(null)
  }
  const modules = normalizeModuleIds(data.modules ?? [])
  const normalized: StoreSession = {
    ...data,
    modules,
    module_hotkeys: data.module_hotkeys ?? DEFAULT_MODULE_HOTKEYS,
    multi_branch_enabled: Boolean(data.multi_branch_enabled),
    branches: data.branches ?? [],
    active_branch: active,
  }
  setOfflineModuleEnabled(modules.includes('20'))
  setSession(normalized)
  if (modules.includes('20')) {
    void cacheSession(normalized)
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoreSession | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshMe = async () => {
    if (!getToken()) {
      setSession(null)
      setOfflineModuleEnabled(false)
      return
    }
    const [me, hotkeys] = await Promise.all([
      api.me(),
      api.getModuleHotkeys().catch(() => null),
    ])
    applySession(
      {
        ...me,
        module_hotkeys:
          hotkeys && Object.keys(hotkeys).length > 0 ? hotkeys : me.module_hotkeys,
      },
      setSession,
    )
  }

  useEffect(() => {
    const handleFocus = () => {
      if (!getToken()) return
      api
        .getModuleHotkeys()
        .then((hk) => {
          if (hk && Object.keys(hk).length > 0) {
            setSession((prev) => (prev ? { ...prev, module_hotkeys: hk } : prev))
          }
        })
        .catch(() => {})
    }
    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        if (getToken()) {
          try {
            const [me, hotkeys] = await Promise.all([
              api.me(),
              api.getModuleHotkeys().catch(() => null),
            ])
            if (active) {
              applySession(
                {
                  ...me,
                  module_hotkeys:
                    hotkeys && Object.keys(hotkeys).length > 0 ? hotkeys : me.module_hotkeys,
                },
                setSession,
              )
            }
          } catch (err) {
            const cached = await loadCachedSession()
            if (
              active &&
              cached &&
              (cached.modules ?? []).includes('20') &&
              (!isBrowserOnline() || err instanceof TypeError)
            ) {
              applySession(cached, setSession)
            } else {
              setToken(null)
              setActiveBranchId(null)
              setOfflineModuleEnabled(false)
              if (active) setSession(null)
            }
          }
        }
      } catch {
        setToken(null)
        setActiveBranchId(null)
        setOfflineModuleEnabled(false)
        if (active) setSession(null)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const login = async (phone: string, password: string) => {
    const res = await api.login(phone, password)
    setToken(res.access_token)
    if (res.active_branch?.id) {
      setActiveBranchId(res.active_branch.id)
    }
    applySession(
      {
        actor: res.actor,
        tenant: res.tenant,
        employee: res.employee,
        modules: res.modules ?? [],
        module_hotkeys: res.module_hotkeys ?? DEFAULT_MODULE_HOTKEYS,
        multi_branch_enabled: res.multi_branch_enabled,
        branches: res.branches,
        active_branch: res.active_branch,
      },
      setSession,
    )
  }

  const logout = () => {
    setToken(null)
    setActiveBranchId(null)
    setOfflineModuleEnabled(false)
    setSession(null)
  }

  const setActiveBranch = async (branchId: number) => {
    setActiveBranchId(branchId)
    applySession(await api.me(), setSession)
  }

  const hasModule = (moduleId: string) => {
    const want = normalizeModuleId(moduleId)
    if (!want) return false
    return normalizeModuleIds(session?.modules ?? []).includes(want)
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        tenant: session?.tenant ?? null,
        employee: session?.employee ?? null,
        actor: session?.actor ?? null,
        modules: session?.modules ?? [],
        moduleHotkeys: session?.module_hotkeys ?? DEFAULT_MODULE_HOTKEYS,
        multiBranchEnabled: Boolean(session?.multi_branch_enabled),
        branches: session?.branches ?? [],
        activeBranch: session?.active_branch ?? null,
        loading,
        login,
        logout,
        refreshMe,
        setActiveBranch,
        hasModule,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth AuthProvider ichida ishlatiladi')
  return ctx
}
