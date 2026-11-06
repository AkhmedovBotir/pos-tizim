import { useEffect, useState, type FormEvent } from 'react'
import { api, type Shift } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

type ShiftCloseModalProps = {
  open: boolean
  shift: Shift | null
  onClose: () => void
  onSaved: () => void
}

function money(value: string | number | null | undefined) {
  const n = Number(value ?? 0)
  if (Number.isNaN(n)) return '0'
  return n.toLocaleString('uz-UZ')
}

export function ShiftCloseModal({ open, shift, onClose, onSaved }: ShiftCloseModalProps) {
  const [closingCash, setClosingCash] = useState('0')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !shift) return
    setError('')
    setClosingCash(String(Number(shift.opening_cash) || 0))
    setNote(shift.note ?? '')
  }, [open, shift])

  const expected = Number(shift?.opening_cash ?? 0)
  const closing = Number(closingCash)
  const previewDiff = Number.isNaN(closing) ? 0 : closing - expected

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!shift) return
    setError('')
    if (Number.isNaN(closing) || closing < 0) {
      setError('Yakuniy naqd noto‘g‘ri')
      return
    }
    setSaving(true)
    try {
      await api.closeShift(shift.id, {
        closing_cash: closing,
        note: note.trim() || null,
      })
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yopish xatosi')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Smena yopish"
      description="Kassadagi haqiqiy naqdni kiriting"
    >
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">
          <p>
            Boshlang‘ich: <span className="font-medium text-slate-900">{money(expected)} so‘m</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Hozircha savdo yo‘q — kutilgan = boshlang‘ich naqd
          </p>
        </div>

        <Input
          label="Yakuniy naqd (so‘m)"
          type="number"
          min={0}
          step="1000"
          value={closingCash}
          onChange={(e) => setClosingCash(e.target.value)}
          required
        />

        <p
          className={`text-sm font-medium ${
            previewDiff === 0
              ? 'text-emerald-700'
              : previewDiff > 0
                ? 'text-teal-700'
                : 'text-rose-700'
          }`}
        >
          Farq (taxminiy): {previewDiff > 0 ? '+' : ''}
          {money(previewDiff)} so‘m
        </p>

        <Input
          label="Izoh (ixtiyoriy)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Bekor
          </Button>
          <Button type="submit" variant="danger" disabled={saving}>
            {saving ? 'Yopilmoqda...' : 'Smena yopish'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
