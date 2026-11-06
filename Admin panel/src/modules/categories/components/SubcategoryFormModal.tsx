import { useEffect, useState, type FormEvent } from 'react'
import { api, type Category, type Subcategory } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

type SubcategoryFormModalProps = {
  open: boolean
  category: Category | null
  subcategory: Subcategory | null
  onClose: () => void
  onSaved: () => void
}

export function SubcategoryFormModal({
  open,
  category,
  subcategory,
  onClose,
  onSaved,
}: SubcategoryFormModalProps) {
  const isEdit = Boolean(subcategory)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [description, setDescription] = useState('')
  const [sortOrder, setSortOrder] = useState('0')
  const [isActive, setIsActive] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    if (subcategory) {
      setName(subcategory.name)
      setCode(subcategory.code ?? '')
      setDescription(subcategory.description ?? '')
      setSortOrder(String(subcategory.sort_order ?? 0))
      setIsActive(subcategory.is_active)
    } else {
      setName('')
      setCode('')
      setDescription('')
      setSortOrder('0')
      setIsActive(true)
    }
  }, [open, subcategory])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!category) return
    setError('')
    setSaving(true)
    try {
      const payload = {
        name,
        code: code.trim() || null,
        description: description.trim() || null,
        sort_order: Number(sortOrder) || 0,
        is_active: isActive,
      }
      if (isEdit && subcategory) {
        await api.updateSubcategory(subcategory.id, payload)
      } else {
        await api.createSubcategory(category.id, payload)
      }
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Subkategoriyani tahrirlash' : 'Yangi subkategoriya'}
      description={category ? `Kategoriya: ${category.name}` : undefined}
    >
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <Input label="Nom" value={name} onChange={(e) => setName(e.target.value)} required />
        <Input
          label="Code (ixtiyoriy)"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="gazli"
        />
        <Input
          label="Tavsif (ixtiyoriy)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Input
          label="Tartib"
          type="number"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
          Faol
        </label>

        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Bekor
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saqlanmoqda...' : 'Saqlash'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
