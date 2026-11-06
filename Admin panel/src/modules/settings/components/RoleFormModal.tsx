import { useEffect, useState, type FormEvent } from 'react'
import { api, type Role } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

type RoleFormModalProps = {
  open: boolean
  role: Role | null
  onClose: () => void
  onSaved: () => void
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64)
}

export function RoleFormModal({ open, role, onClose, onSaved }: RoleFormModalProps) {
  const isEdit = Boolean(role)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [description, setDescription] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [codeTouched, setCodeTouched] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setCodeTouched(false)
    if (role) {
      setName(role.name)
      setCode(role.code)
      setDescription(role.description ?? '')
      setIsActive(role.is_active)
    } else {
      setName('')
      setCode('')
      setDescription('')
      setIsActive(true)
    }
  }, [open, role])

  const onNameChange = (value: string) => {
    setName(value)
    if (!isEdit && !codeTouched) setCode(slugify(value))
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      if (isEdit && role) {
        await api.updateRole(role.id, {
          name,
          code,
          description: description || null,
          is_active: isActive,
        })
      } else {
        await api.createRole({
          name,
          code,
          description: description || null,
          is_active: isActive,
        })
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
      title={isEdit ? 'Rolni tahrirlash' : 'Yangi rol'}
      description="Nom, code va tavsif"
    >
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Nom"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Kassir"
            required
          />
          <Input
            label="Code"
            value={code}
            onChange={(e) => {
              setCodeTouched(true)
              setCode(slugify(e.target.value))
            }}
            placeholder="cashier"
            required
          />
        </div>

        <Input
          label="Tavsif (ixtiyoriy)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Savdo va kassa amallari"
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

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Bekor qilish
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saqlanmoqda...' : 'Saqlash'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
