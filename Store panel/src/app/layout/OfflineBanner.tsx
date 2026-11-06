import { Link } from 'react-router-dom'
import { CloudOff, RefreshCw, WifiOff } from 'lucide-react'
import { useOffline } from '@/shared/offline/OfflineContext'
import { useAuth } from '@/shared/auth/AuthContext'

export function OfflineBanner() {
  const { hasModule } = useAuth()
  const { online, pending, syncing, syncNow, enabled } = useOffline()

  if (!hasModule('20') && !enabled) return null
  if (online && pending === 0) return null

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-sm md:px-6 ${
        online
          ? 'border-amber-200 bg-amber-50 text-amber-900'
          : 'border-rose-200 bg-rose-50 text-rose-900'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        {online ? <CloudOff size={16} /> : <WifiOff size={16} />}
        <span>
          {online
            ? `${pending} ta savdo sinxronlashni kutmoqda`
            : 'Oflayn rejim — savdolar mahalliy navbatga yoziladi'}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {online && pending > 0 ? (
          <button
            type="button"
            disabled={syncing}
            onClick={() => void syncNow()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1 text-xs font-medium hover:bg-white disabled:opacity-50"
          >
            <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} />
            Sinxronlash
          </button>
        ) : null}
        <Link
          to="/offline"
          className="rounded-lg bg-white/80 px-2.5 py-1 text-xs font-medium hover:bg-white"
        >
          Batafsil
        </Link>
      </div>
    </div>
  )
}
