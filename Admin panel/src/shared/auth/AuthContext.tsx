import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { api, getToken, setToken, type Admin } from '@/shared/lib/api'

type AuthContextValue = {
  admin: Admin | null
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  refreshMe: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshMe = async () => {
    if (!getToken()) {
      setAdmin(null)
      return
    }
    const me = await api.me()
    setAdmin(me)
  }

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        if (getToken()) {
          const me = await api.me()
          if (active) setAdmin(me)
        }
      } catch {
        setToken(null)
        if (active) setAdmin(null)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const login = async (username: string, password: string) => {
    const res = await api.login(username, password)
    setToken(res.access_token)
    setAdmin(res.admin)
  }

  const logout = () => {
    setToken(null)
    setAdmin(null)
  }

  return (
    <AuthContext.Provider value={{ admin, loading, login, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth AuthProvider ichida ishlatiladi')
  return ctx
}
