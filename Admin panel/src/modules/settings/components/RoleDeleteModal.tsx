import { useState } from 'react'
import { api, type Role } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'

type RoleDeleteModalProps = {
  open: boolean
  role: Role | null
  onClose: () => void
  onDeleted: () => void
}

export function RoleDeleteModal({ open, role, onClose, onDeleted }: RoleDeleteModalProps) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onConfirm = async () => {
    if (!role) return
    setError('')
    setLoading(true)
    try {
      await api.deleteRole(role.id)
      onDeleted()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'O‘chirish xatosi')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Rolni o‘chirish"
      description="Bu amalni qaytarib bo‘lmaydi."
      size="sm"
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{role?.name}</span> (
          <code className="text-xs">{role?.code}</code>) o‘chirilsinmi?
        </p>

        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
            Bekor
          </Button>
          <Button type="button" variant="danger" onClick={() => void onConfirm()} disabled={loading}>
            {loading ? 'O‘chirilmoqda...' : 'O‘chirish'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
