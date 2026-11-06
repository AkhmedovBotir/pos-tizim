import { useAuth } from '@/shared/auth/AuthContext'
import { API_BASE } from '@/shared/lib/api'
import { detectPlatform } from '@/shared/lib/platform'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { ReceiptNotifySettings } from '@/modules/ereceipt/components/ReceiptNotifySettings'

const ERECEIPT_MODULE = '15'

export function SettingsPage() {
  const { tenant, employee, actor, modules, hasModule } = useAuth()
  const ereceipt = hasModule(ERECEIPT_MODULE)

  return (
    <PageShell title="Sozlamalar" description="Do‘kon sessiyasi va chek xabarnomalari.">
      <Box title="Sessiya">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Do‘kon</dt>
            <dd className="font-medium text-slate-900">{tenant?.name}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Kirish turi</dt>
            <dd className="text-slate-800">
              {actor === 'employee' ? 'Xodim' : 'Do‘kon egasi'}
            </dd>
          </div>
          {actor === 'employee' && employee ? (
            <>
              <div>
                <dt className="text-slate-500">Xodim</dt>
                <dd className="text-slate-800">{employee.name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Rol</dt>
                <dd className="text-emerald-700">{employee.role_name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Telefon</dt>
                <dd className="text-slate-800">{employee.phone}</dd>
              </div>
            </>
          ) : (
            <div>
              <dt className="text-slate-500">Telefon</dt>
              <dd className="text-slate-800">{tenant?.phone}</dd>
            </div>
          )}
          <div>
            <dt className="text-slate-500">Ochiq modullar</dt>
            <dd className="text-slate-800">{modules.length} ta</dd>
          </div>
          <div>
            <dt className="text-slate-500">API</dt>
            <dd className="font-mono text-xs text-slate-800">{API_BASE}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Platform</dt>
            <dd className="text-teal-700">{detectPlatform()}</dd>
          </div>
        </dl>
      </Box>

      {ereceipt ? (
        <ReceiptNotifySettings />
      ) : (
        <Box className="text-sm text-slate-600">
          Chek xabarnomalari uchun Admin panelda <strong>15</strong>-modulni oching. Dizayn —
          «Elektron chek» menyusida.
        </Box>
      )}
    </PageShell>
  )
}
