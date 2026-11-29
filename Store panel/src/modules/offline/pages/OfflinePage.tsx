import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router-dom'
import { CloudOff, RefreshCw, Trash2, Wifi, WifiOff } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { useOffline } from '@/shared/offline/OfflineContext'
import {
  listPendingSales,
  removePending,
  type PendingSale,
} from '@/shared/lib/offline'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'

const MODULE_ID = '20'

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })
}

export function OfflinePage() {
  const { t } = useTranslation('pages')
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)
  const { online, pending, syncing, syncNow, refresh, lastError } = useOffline()
  const [rows, setRows] = useState<PendingSale[]>([])
  const [msg, setMsg] = useState('')

  const reload = async () => {
    setRows(await listPendingSales())
    await refresh()
  }

  useEffect(() => {
    if (!allowed) return
    void reload()
  }, [allowed, pending])

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title={t('offline.title', { defaultValue: 'Oflayn rejim' })}
      description={t('offline.description', {
        defaultValue: 'Internet uzilganda savdolar mahalliy navbatda saqlanadi, qaytgach sinxronlanadi.',
      })}
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div
            className={`rounded-2xl border px-4 py-3 ${
              online
                ? 'border-emerald-200 bg-emerald-50'
                : 'border-amber-200 bg-amber-50'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-medium">
              {online ? (
                <Wifi size={16} className="text-emerald-700" />
              ) : (
                <WifiOff size={16} className="text-amber-800" />
              )}
              {online ? 'Online' : 'Oflayn'}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {online ? 'Serverga ulangan' : 'Mahalliy navbat ishlayapti'}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs text-slate-500">Kutilayotgan savdolar</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{pending}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <Button
              type="button"
              className="w-full"
              disabled={!online || syncing || pending === 0}
              onClick={() => {
                void (async () => {
                  setMsg('')
                  await syncNow()
                  await reload()
                  setMsg('Sinxronlash tugadi')
                })()
              }}
            >
              <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Sinxron…' : 'Hozir sinxronlash'}
            </Button>
          </div>
        </div>

        {lastError ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            Oxirgi xato: {lastError}
          </p>
        ) : null}
        {msg ? (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {msg}
          </p>
        ) : null}

        <Box title="Navbatdagi savdolar">
          {rows.length === 0 ? (
            <p className="text-sm text-slate-500">Navbat bo‘sh.</p>
          ) : (
            <ul className="space-y-2">
              {rows.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 px-3 py-2.5"
                >
                  <CloudOff size={16} className="text-amber-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800">
                      {money(r.preview.total)} so‘m · {r.preview.lines_count} qator ·{' '}
                      {r.preview.payment_method}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(r.created_at).toLocaleString('uz-UZ')} · {r.status}
                      {r.error ? ` · ${r.error}` : ''}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    className="!px-2 !py-1.5 text-rose-600"
                    onClick={() => {
                      void (async () => {
                        if (!window.confirm('Navbatdan o‘chirilsinmi?')) return
                        await removePending(r.id)
                        await reload()
                      })()
                    }}
                  >
                    <Trash2 size={14} />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Box>

        <p className="text-xs text-slate-500">
          Maslahat: onlayn bo‘lganda mahsulotlarni bir marta qidirib chiqing — oflaynda shtrix-kod
          keshi ishlaydi. Kassaga:{' '}
          <Link to="/sales" className="text-emerald-700 underline">
            Savdo
          </Link>
        </p>
      </div>
    </PageShell>
  )
}
