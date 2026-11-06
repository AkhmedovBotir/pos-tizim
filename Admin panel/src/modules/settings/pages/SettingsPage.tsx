import { useEffect, useState } from 'react'
import { Pencil, Plus, Shield, Trash2 } from 'lucide-react'
import { api, type Role } from '@/shared/lib/api'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { RoleFormModal } from '@/modules/settings/components/RoleFormModal'
import { RoleDeleteModal } from '@/modules/settings/components/RoleDeleteModal'

export function SettingsPage() {
  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Role | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState<Role | null>(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      setRoles(await api.listRoles())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (item: Role) => {
    setEditing(item)
    setFormOpen(true)
  }

  const openDelete = (item: Role) => {
    setDeleting(item)
    setDeleteOpen(true)
  }

  return (
    <PageShell
      title="Sozlamalar"
      description="Platforma rollari boshqaruvi."
      actions={
        <Button onClick={openCreate}>
          <Plus size={16} />
          Yangi rol
        </Button>
      }
    >
      <Box title="Rollar ro‘yxati" actions={<Shield size={18} className="text-emerald-600" />}>
        {loading ? <p className="text-sm text-slate-500">Yuklanmoqda...</p> : null}
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}

        {!loading && !error ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="px-2 py-3 font-medium">Nom</th>
                  <th className="px-2 py-3 font-medium">Code</th>
                  <th className="px-2 py-3 font-medium">Holat</th>
                  <th className="px-2 py-3 font-medium">Amallar</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((item) => (
                  <tr key={item.id} className="border-b border-slate-50 last:border-0">
                    <td className="px-2 py-3">
                      <p className="font-medium text-slate-800">{item.name}</p>
                      {item.description ? (
                        <p className="mt-0.5 text-xs text-slate-500">{item.description}</p>
                      ) : null}
                    </td>
                    <td className="px-2 py-3 font-mono text-xs text-slate-600">{item.code}</td>
                    <td className="px-2 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          item.is_active
                            ? 'bg-emerald-50 text-emerald-700'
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
            {roles.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Hali rol yo‘q. «Yangi rol» tugmasini bosing.
              </p>
            ) : null}
          </div>
        ) : null}
      </Box>

      <RoleFormModal
        open={formOpen}
        role={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => void load()}
      />

      <RoleDeleteModal
        open={deleteOpen}
        role={deleting}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => void load()}
      />
    </PageShell>
  )
}
