import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { API_BASE } from '@/shared/lib/api'
import { detectPlatform } from '@/shared/lib/platform'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { ReceiptNotifySettings } from '@/modules/ereceipt/components/ReceiptNotifySettings'

const ERECEIPT_MODULE = '15'

export function SettingsPage() {
  const { tenant, employee, actor, modules, hasModule, refreshMe } = useAuth()
  const ereceipt = hasModule(ERECEIPT_MODULE)
  const storeCode = (tenant?.store_code || '').trim().toUpperCase()
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    void refreshMe().catch(() => null)
  }, [refreshMe])

  const copyStoreCode = async () => {
    if (!storeCode) return
    try {
      await navigator.clipboard.writeText(storeCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      /* ignore */
    }
  }

  return (
    <PageShell title="Sozlamalar" description="Do‘kon sessiyasi va chek xabarnomalari.">
      <Box title="Do‘kon ID">
        <p className="mb-3 text-sm text-slate-600">
          Agent Telegram botga kirish uchun shu ID ni yuboring.
        </p>
        {storeCode ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 dark:border-teal-800 dark:bg-teal-950/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700/80 dark:text-teal-300/80">
                Do‘kon ID
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold tracking-[0.18em] text-teal-900 dark:text-teal-100">
                {storeCode}
              </p>
            </div>
            <Button type="button" variant="secondary" onClick={() => void copyStoreCode()}>
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Nusxa olindi' : 'Nusxa olish'}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-amber-800 dark:text-amber-200">
            Do‘kon ID hali tayinlanmagan. Admin / tenant sozlamalarini tekshiring.
          </p>
        )}
      </Box>

      <Box title="Sessiya">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Do‘kon</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">{tenant?.name}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Kirish turi</dt>
            <dd className="text-slate-800 dark:text-slate-200">
              {actor === 'employee' ? 'Xodim' : 'Do‘kon egasi'}
            </dd>
          </div>
          {actor === 'employee' && employee ? (
            <>
              <div>
                <dt className="text-slate-500">Xodim</dt>
                <dd className="text-slate-800 dark:text-slate-200">{employee.name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Rol</dt>
                <dd className="text-emerald-700 dark:text-emerald-400">{employee.role_name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Telefon</dt>
                <dd className="text-slate-800 dark:text-slate-200">{employee.phone}</dd>
              </div>
            </>
          ) : (
            <div>
              <dt className="text-slate-500">Telefon</dt>
              <dd className="text-slate-800 dark:text-slate-200">{tenant?.phone}</dd>
            </div>
          )}
          <div>
            <dt className="text-slate-500">Ochiq modullar</dt>
            <dd className="text-slate-800 dark:text-slate-200">{modules.length} ta</dd>
          </div>
          <div>
            <dt className="text-slate-500">API</dt>
            <dd className="font-mono text-xs text-slate-800 dark:text-slate-200">{API_BASE}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Platform</dt>
            <dd className="text-teal-700 dark:text-teal-400">{detectPlatform()}</dd>
          </div>
        </dl>
      </Box>

      {ereceipt ? (
        <ReceiptNotifySettings />
      ) : (
        <Box className="text-sm text-slate-600 dark:text-slate-300">
          Chek xabarnomalari uchun Admin panelda <strong>15</strong>-modulni oching. Dizayn —
          «Elektron chek» menyusida.
        </Box>
      )}
    </PageShell>
  )
}
