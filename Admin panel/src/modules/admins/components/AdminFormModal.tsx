import { useEffect, useState, type FormEvent } from 'react'
import { api, type Admin } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { PhoneInput } from '@/shared/ui/PhoneInput'

type AdminFormModalProps = {
  open: boolean
  admin: Admin | null
  onClose: () => void
  onSaved: () => void
}

export function AdminFormModal({ open, admin, onClose, onSaved }: AdminFormModalProps) {
  const isEdit = Boolean(admin)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setPassword('')
    if (admin) {
      setName(admin.name)
      setPhone(admin.phone)
      setUsername(admin.username)
    } else {
      setName('')
      setPhone('')
      setUsername('')
    }
  }, [open, admin])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      if (isEdit && admin) {
        await api.updateAdmin(admin.id, {
          name,
          phone,
          username,
          ...(password ? { password } : {}),
        })
      } else {
        if (!password) throw new Error('Parol majburiy')
        await api.createAdmin({ name, phone, username, password })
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
      title={isEdit ? 'Adminni tahrirlash' : 'Yangi admin'}
      description="name, phone, username, password"
    >
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <Input label="Ism" value={name} onChange={(e) => setName(e.target.value)} required />
        <PhoneInput
          label="Telefon"
          value={phone}
          onChange={setPhone}
          required
        />
        <Input
          label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <Input
          label={isEdit ? 'Yangi parol (ixtiyoriy)' : 'Parol'}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required={!isEdit}
          minLength={isEdit ? undefined : 6}
        />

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
