import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import { Pencil, Plus, Trash2, Users } from 'lucide-react'
import { api, type Employee, type RoleOption } from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { EmployeeFormModal } from '@/modules/employees/components/EmployeeFormModal'
import { EmployeeDeleteModal } from '@/modules/employees/components/EmployeeDeleteModal'

const MODULE_ID = '06'

export function EmployeesPage() {
  const { t } = useTranslation('pages')
  const { tenant, hasModule } = useAuth()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [roles, setRoles] = useState<RoleOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState<Employee | null>(null)

  const allowed = hasModule(MODULE_ID)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [list, activeRoles] = await Promise.all([
        api.listEmployees(),
        api.listActiveRoles(),
      ])
      setEmployees(list)
      setRoles(activeRoles)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!allowed) return
    void load()
  }, [allowed])

  if (!allowed) {
    return <Navigate to="/" replace />
  }

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (item: Employee) => {
    setEditing(item)
    setFormOpen(true)
  }

  const openDelete = (item: Employee) => {
    setDeleting(item)
    setDeleteOpen(true)
  }

  return (
    <PageShell
      title={t('employees.title', { defaultValue: 'Xodimlar' })}
      description={t('employees.description', {
        defaultValue: 'Xodimlarga platformadagi rollarni biriktiring.',
      })}
      actions={
        <Button onClick={openCreate} disabled={!roles.length && !loading}>
          <Plus size={16} />
          Yangi xodim
        </Button>
      }
    >
      <Box title="Ro‘yxat" actions={<Users size={18} className="text-emerald-600" />}>
        {loading ? <p className="text-sm text-slate-500">{t('common:loading')}</p> : null}
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}

        {!loading && !error && !roles.length ? (
          <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Faol rol yo‘q. Avval Admin panel → Sozlamalar → Rollarda rol yarating.
          </p>
        ) : null}

        {!loading && !error ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                  <tr className="border-b border-slate-100 text-slate-500">
                    <th className="px-2 py-3 font-medium">Ism</th>
                    <th className="px-2 py-3 font-medium">Telefon</th>
                    <th className="px-2 py-3 font-medium">Rol</th>
                    <th className="px-2 py-3 font-medium">Modullar</th>
                    <th className="px-2 py-3 font-medium">Holat</th>
                    <th className="px-2 py-3 font-medium">Amallar</th>
                  </tr>
              </thead>
              <tbody>
                {employees.map((item) => (
                  <tr key={item.id} className="border-b border-slate-50 last:border-0">
                    <td className="px-2 py-3 font-medium text-slate-800">{item.name}</td>
                    <td className="px-2 py-3 text-slate-600">{item.phone}</td>
                    <td className="px-2 py-3">
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        {item.role_name}
                      </span>
                    </td>
                    <td className="px-2 py-3 text-slate-600">
                      {item.modules?.length ?? 0} ta
                    </td>
                    <td className="px-2 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          item.is_active
                            ? 'bg-teal-50 text-teal-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {item.is_active ? 'Faol' : 'Nofaol'}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          className="!px-3 !py-2"
                          onClick={() => openEdit(item)}
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          variant="danger"
                          className="!px-3 !py-2"
                          onClick={() => openDelete(item)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {employees.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Hali xodim yo‘q. «Yangi xodim» tugmasini bosing.
              </p>
            ) : null}
          </div>
        ) : null}
      </Box>

      <EmployeeFormModal
        open={formOpen}
        employee={editing}
        roles={roles}
        storeModules={tenant?.modules ?? []}
        onClose={() => setFormOpen(false)}
        onSaved={() => void load()}
      />

      <EmployeeDeleteModal
        open={deleteOpen}
        employee={deleting}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => void load()}
      />
    </PageShell>
  )
}
