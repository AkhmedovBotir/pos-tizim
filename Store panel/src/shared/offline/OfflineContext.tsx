import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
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
  const stopWatchRef = useRef<(() => void) | null>(null)
  const unsubRef = useRef<(() => void) | null>(null)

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

  const ensureWatch = useCallback(() => {
    if (!isOfflineModuleEnabled()) {
      stopWatchRef.current?.()
      stopWatchRef.current = null
      unsubRef.current?.()
      unsubRef.current = null
      return
    }
    if (stopWatchRef.current) return
    stopWatchRef.current = startOfflineSyncWatch()
    unsubRef.current = subscribeSync((info) => {
      setPending(info.pending)
      setLastError(info.lastError)
    })
    void refresh()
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
    ensureWatch()
    return () => {
      stopWatchRef.current?.()
      stopWatchRef.current = null
      unsubRef.current?.()
      unsubRef.current = null
    }
  }, [ensureWatch])

  useEffect(() => {
    const t = window.setInterval(() => {
      const on = isOfflineModuleEnabled()
      setEnabled(on)
      if (on) ensureWatch()
      else {
        stopWatchRef.current?.()
        stopWatchRef.current = null
        unsubRef.current?.()
        unsubRef.current = null
      }
      void refresh()
    }, 3000)
    return () => window.clearInterval(t)
  }, [ensureWatch, refresh])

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
