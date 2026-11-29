import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Building2, KeyRound, Pencil, Plus, Trash2 } from 'lucide-react'
import { api, type Tenant } from '@/shared/lib/api'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { TenantFormModal } from '@/modules/tenants/components/TenantFormModal'
import { TenantDeleteModal } from '@/modules/tenants/components/TenantDeleteModal'
import { TenantModulesModal } from '@/modules/tenants/components/TenantModulesModal'

const statusLabel: Record<string, string> = {
  active: 'Faol',
  trial: 'Sinov',
  inactive: 'Nofaql',
}

const statusClass: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700',
  trial: 'bg-amber-50 text-amber-700',
  inactive: 'bg-slate-100 text-slate-600',
}

export function TenantsPage() {
  const { t } = useTranslation('pages')
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Tenant | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState<Tenant | null>(null)
  const [modulesOpen, setModulesOpen] = useState(false)
  const [modulesTenant, setModulesTenant] = useState<Tenant | null>(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      setTenants(await api.listTenants())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <PageShell
      title={t('tenants.title', { defaultValue: 'Do‘konlar' })}
      description={t('tenants.description', {
        defaultValue: 'Savdo nuqtalari CRUD va modul ruxsatlari.',
      })}
      actions={
        <Button
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <Plus size={16} />
          Yangi do‘kon
        </Button>
      }
    >
      <Box title="Ro‘yxat" actions={<Building2 size={18} className="text-emerald-600" />}>
        {loading ? <p className="text-sm text-slate-500">{t('common:loading')}</p> : null}
        {error ? (
          <p className="text-sm text-rose-600">
            {error}
            <span className="mt-1 block text-xs text-slate-500">
              Tenant servis: <code>python run.py tenant</code>
            </span>
          </p>
        ) : null}

        {!loading && !error ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="px-2 py-3 font-medium">Nomi</th>
                  <th className="px-2 py-3 font-medium">Telefon</th>
                  <th className="px-2 py-3 font-medium">Shahar</th>
                  <th className="px-2 py-3 font-medium">Holat</th>
                  <th className="px-2 py-3 font-medium">Modullar</th>
                  <th className="px-2 py-3 font-medium">Amallar</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((item) => (
                  <tr key={item.id} className="border-b border-slate-50 last:border-0">
                    <td className="px-2 py-3">
                      <p className="font-medium text-slate-800">{item.name}</p>
                      {item.address ? (
                        <p className="text-xs text-slate-400">{item.address}</p>
                      ) : null}
                    </td>
                    <td className="px-2 py-3 text-slate-600">{item.phone}</td>
                    <td className="px-2 py-3 text-slate-600">{item.city}</td>
                    <td className="px-2 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          statusClass[item.status] ?? statusClass.inactive
                        }`}
                      >
                        {statusLabel[item.status] ?? item.status}
                      </span>
                    </td>
                    <td className="px-2 py-3 text-slate-600">{item.modules?.length ?? 0}</td>
                    <td className="px-2 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="primary"
                          className="!px-3 !py-2"
                          onClick={() => {
                            setModulesTenant(item)
                            setModulesOpen(true)
                          }}
                        >
                          <KeyRound size={14} />
                          {/* Ruxsatlar */}
                        </Button>
                        <Button
                          variant="secondary"
                          className="!px-3 !py-2"
                          onClick={() => {
                            setEditing(item)
                            setFormOpen(true)
                          }}
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          variant="danger"
                          className="!px-3 !py-2"
                          onClick={() => {
                            setDeleting(item)
                            setDeleteOpen(true)
                          }}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {tenants.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Hali do‘kon yo‘q. «Yangi do‘kon» tugmasini bosing.
              </p>
            ) : null}
          </div>
        ) : null}
      </Box>

      <TenantFormModal
        open={formOpen}
        tenant={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => void load()}
      />

      <TenantDeleteModal
        open={deleteOpen}
        tenant={deleting}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => void load()}
      />

      <TenantModulesModal
        open={modulesOpen}
        tenant={modulesTenant}
        onClose={() => setModulesOpen(false)}
        onSaved={() => void load()}
      />
    </PageShell>
  )
}
