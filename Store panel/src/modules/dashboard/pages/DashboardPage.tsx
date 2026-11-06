import { Link } from 'react-router-dom'
import { Package } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { getGrantedModules, groupModules } from '@/shared/lib/posModules'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'

export function DashboardPage() {
  const { tenant, employee, actor, modules } = useAuth()
  const granted = getGrantedModules(modules)
  const grouped = groupModules(granted)
  const greet =
    actor === 'employee' && employee ? employee.name : (tenant?.name ?? 'Do‘kon')

  return (
    <PageShell
      title={`Salom, ${greet}`}
      description={
        actor === 'employee'
          ? `Rol: ${employee?.role_name ?? '—'} · faqat sizga berilgan modullar ochiq.`
          : 'Do‘kon egasi: Admin bergan barcha ochiq modullar.'
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Box>
          <p className="text-xs text-slate-500">Ochiq modullar</p>
          <p className="mt-1 text-2xl font-semibold text-emerald-700">{granted.length}</p>
        </Box>
        <Box>
          <p className="text-xs text-slate-500">Shahar</p>
          <p className="mt-1 text-lg font-semibold text-slate-900">{tenant?.city}</p>
        </Box>
        <Box>
          <p className="text-xs text-slate-500">Kirish</p>
          <p className="mt-1 text-lg font-semibold text-teal-700">
            {actor === 'employee' ? employee?.role_name : 'Do‘kon egasi'}
          </p>
        </Box>
      </div>

      {granted.length === 0 ? (
        <Box className="text-center text-sm text-slate-500">
          {actor === 'employee'
            ? 'Sizga hali modul ruxsati berilmagan. Do‘kon egasi xodim sozlamalaridan ochishi mumkin.'
            : 'Hali hech qanday modul ochilmagan. Admin panelda «Ruxsatlar» orqali oching.'}
        </Box>
      ) : (
        <div className="space-y-4">
          {(Object.entries(grouped) as [string, typeof granted][]).map(([group, list]) => (
            <Box key={group} title={group}>
              <ul className="grid gap-2 sm:grid-cols-2">
                {list.map((m) => (
                  <li key={m.id}>
                    <Link
                      to={m.path}
                      className="flex items-center gap-2 rounded-xl border border-slate-100 px-3 py-2.5 text-sm text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50/50"
                    >
                      <Package size={16} className="text-emerald-600" />
                      {m.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </Box>
          ))}
        </div>
      )}
    </PageShell>
  )
}
