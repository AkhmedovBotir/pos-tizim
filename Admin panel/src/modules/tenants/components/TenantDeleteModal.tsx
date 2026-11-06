import { useState } from 'react'
import { api, type Tenant } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'

type TenantDeleteModalProps = {
  open: boolean
  tenant: Tenant | null
  onClose: () => void
  onDeleted: () => void
}

export function TenantDeleteModal({ open, tenant, onClose, onDeleted }: TenantDeleteModalProps) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onConfirm = async () => {
    if (!tenant) return
    setError('')
    setLoading(true)
    try {
      await api.deleteTenant(tenant.id)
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
      title="Do‘konni o‘chirish"
      description="Bu amalni qaytarib bo‘lmaydi."
      size="sm"
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{tenant?.name}</span> ({tenant?.city}){' '}
          o‘chirilsinmi?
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
