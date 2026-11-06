import { useState } from 'react'
import { api, type Employee } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'

type EmployeeDeleteModalProps = {
  open: boolean
  employee: Employee | null
  onClose: () => void
  onDeleted: () => void
}

export function EmployeeDeleteModal({
  open,
  employee,
  onClose,
  onDeleted,
}: EmployeeDeleteModalProps) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onConfirm = async () => {
    if (!employee) return
    setError('')
    setLoading(true)
    try {
      await api.deleteEmployee(employee.id)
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
      title="Xodimni o‘chirish"
      description="Bu amalni qaytarib bo‘lmaydi."
      size="sm"
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{employee?.name}</span> (
          {employee?.phone}) o‘chirilsinmi?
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
