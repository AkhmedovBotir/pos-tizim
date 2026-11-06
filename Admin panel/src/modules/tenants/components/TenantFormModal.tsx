import { useEffect, useState, type FormEvent } from 'react'
import { api, type Tenant, type TenantStatus } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { PhoneInput } from '@/shared/ui/PhoneInput'
import { Select } from '@/shared/ui/Select'

type TenantFormModalProps = {
  open: boolean
  tenant: Tenant | null
  onClose: () => void
  onSaved: () => void
}

const STATUS_OPTIONS = [
  { value: 'active', label: 'Faol' },
  { value: 'trial', label: 'Sinov' },
  { value: 'inactive', label: 'Nofaql' },
]

export function TenantFormModal({ open, tenant, onClose, onSaved }: TenantFormModalProps) {
  const isEdit = Boolean(tenant)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [address, setAddress] = useState('')
  const [status, setStatus] = useState<TenantStatus>('active')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setPassword('')
    if (tenant) {
      setName(tenant.name)
      setPhone(tenant.phone)
      setCity(tenant.city)
      setAddress(tenant.address ?? '')
      setStatus(tenant.status)
    } else {
      setName('')
      setPhone('')
      setCity('')
      setAddress('')
      setStatus('active')
    }
  }, [open, tenant])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      if (isEdit && tenant) {
        await api.updateTenant(tenant.id, {
          name,
          phone,
          city,
          address: address.trim() || null,
          status,
          ...(password ? { password } : {}),
        })
      } else {
        if (!password) throw new Error('Parol majburiy')
        await api.createTenant({
          name,
          phone,
          city,
          address: address.trim() || null,
          status,
          password,
          modules: [],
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
      title={isEdit ? 'Do‘konni tahrirlash' : 'Yangi do‘kon'}
      description="Savdo paneliga telefon + parol bilan kiriladi."
    >
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <Input label="Nomi" value={name} onChange={(e) => setName(e.target.value)} required />
        <PhoneInput
          label="Telefon (login)"
          value={phone}
          onChange={setPhone}
          required
        />
        <Input label="Shahar" value={city} onChange={(e) => setCity(e.target.value)} required />
        <Input
          label="Manzil"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Ko‘cha, uy..."
        />
        <Select
          label="Holat"
          value={status}
          onChange={(e) => setStatus(e.target.value as TenantStatus)}
          options={STATUS_OPTIONS}
        />
        <Input
          label={isEdit ? 'Yangi parol (ixtiyoriy)' : 'Parol'}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required={!isEdit}
          minLength={isEdit ? undefined : 6}
          placeholder={isEdit ? 'O‘zgartirmasangiz bo‘sh qoldiring' : '••••••••'}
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
