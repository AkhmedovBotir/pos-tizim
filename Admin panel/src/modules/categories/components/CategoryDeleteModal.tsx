import { useState } from 'react'
import { api, type Category } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'

type CategoryDeleteModalProps = {
  open: boolean
  category: Category | null
  onClose: () => void
  onDeleted: () => void
}

export function CategoryDeleteModal({
  open,
  category,
  onClose,
  onDeleted,
}: CategoryDeleteModalProps) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onConfirm = async () => {
    if (!category) return
    setError('')
    setLoading(true)
    try {
      await api.deleteCategory(category.id)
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
      title="Kategoriyani o‘chirish"
      description="Ichidagi barcha subkategoriyalar ham o‘chadi."
      size="sm"
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{category?.name}</span> o‘chirilsinmi?
          {category?.subcategories_count ? (
            <span className="mt-1 block text-xs text-amber-700">
              {category.subcategories_count} ta subkategoriya ham o‘chadi.
            </span>
          ) : null}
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
