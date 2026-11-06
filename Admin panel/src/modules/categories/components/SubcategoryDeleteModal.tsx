import { useState } from 'react'
import { api, type Subcategory } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'

type SubcategoryDeleteModalProps = {
  open: boolean
  subcategory: Subcategory | null
  onClose: () => void
  onDeleted: () => void
}

export function SubcategoryDeleteModal({
  open,
  subcategory,
  onClose,
  onDeleted,
}: SubcategoryDeleteModalProps) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onConfirm = async () => {
    if (!subcategory) return
    setError('')
    setLoading(true)
    try {
      await api.deleteSubcategory(subcategory.id)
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
      title="Subkategoriyani o‘chirish"
      description="Bu amalni qaytarib bo‘lmaydi."
      size="sm"
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{subcategory?.name}</span> o‘chirilsinmi?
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
