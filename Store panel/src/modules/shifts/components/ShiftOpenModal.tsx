import { useEffect, useState, type FormEvent } from 'react'
import { api } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

type ShiftOpenModalProps = {
  open: boolean
  onClose: () => void
  onSaved: () => void
}

export function ShiftOpenModal({ open, onClose, onSaved }: ShiftOpenModalProps) {
  const [openingCash, setOpeningCash] = useState('0')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setOpeningCash('0')
    setNote('')
  }, [open])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const cash = Number(openingCash)
    if (Number.isNaN(cash) || cash < 0) {
      setError('Boshlang‘ich naqd noto‘g‘ri')
      return
    }
    setSaving(true)
    try {
      await api.openShift({
        opening_cash: cash,
        note: note.trim() || null,
      })
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ochish xatosi')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Smena ochish"
      description="Kassadagi boshlang‘ich naqdni kiriting"
    >
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <Input
          label="Boshlang‘ich naqd (so‘m)"
          type="number"
          min={0}
          step="1000"
          value={openingCash}
          onChange={(e) => setOpeningCash(e.target.value)}
          required
        />
        <Input
          label="Izoh (ixtiyoriy)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Masalan: ertalabki smena"
        />

        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Bekor
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Ochilmoqda...' : 'Smena ochish'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
