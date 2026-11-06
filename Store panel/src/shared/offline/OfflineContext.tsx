import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import {
  countPendingSales,
  isBrowserOnline,
  isOfflineModuleEnabled,
  startOfflineSyncWatch,
  subscribeSync,
  syncPendingSales,
} from '@/shared/lib/offline'

type OfflineContextValue = {
  online: boolean
  enabled: boolean
  pending: number
  lastError: string | null
  syncing: boolean
  syncNow: () => Promise<void>
  refresh: () => Promise<void>
}

const OfflineContext = createContext<OfflineContextValue | null>(null)

export function OfflineProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState(isBrowserOnline())
  const [enabled, setEnabled] = useState(() => isOfflineModuleEnabled())
  const [pending, setPending] = useState(0)
  const [lastError, setLastError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)

  const refresh = useCallback(async () => {
    if (!isOfflineModuleEnabled()) {
      setPending(0)
      return
    }
    setPending(await countPendingSales())
  }, [])

  const syncNow = useCallback(async () => {
    if (!isOfflineModuleEnabled()) return
    setSyncing(true)
    try {
      await syncPendingSales()
      await refresh()
    } finally {
      setSyncing(false)
    }
  }, [refresh])

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    if (!isOfflineModuleEnabled()) return
    const stopWatch = startOfflineSyncWatch()
    const unsub = subscribeSync((info) => {
      setPending(info.pending)
      setLastError(info.lastError)
    })
    void refresh()
    return () => {
      stopWatch()
      unsub()
    }
  }, [refresh])

  useEffect(() => {
    const t = window.setInterval(() => {
      setEnabled(isOfflineModuleEnabled())
      void refresh()
    }, 8000)
    return () => window.clearInterval(t)
  }, [refresh])

  return (
    <OfflineContext.Provider
      value={{
        online,
        enabled,
        pending,
        lastError,
        syncing,
        syncNow,
        refresh,
      }}
    >
      {children}
    </OfflineContext.Provider>
  )
}

export function useOffline() {
  const ctx = useContext(OfflineContext)
  if (!ctx) {
    return {
      online: true,
      enabled: false,
      pending: 0,
      lastError: null,
      syncing: false,
      syncNow: async () => {},
      refresh: async () => {},
    } satisfies OfflineContextValue
  }
  return ctx
}
