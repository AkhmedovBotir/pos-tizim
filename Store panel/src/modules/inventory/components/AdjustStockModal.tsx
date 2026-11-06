import { useEffect, useState, type FormEvent } from 'react'
import { api, type StockItem } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

type AdjustStockModalProps = {
  open: boolean
  item: StockItem | null
  onClose: () => void
  onSaved: () => void
}

export function AdjustStockModal({ open, item, onClose, onSaved }: AdjustStockModalProps) {
  const [delta, setDelta] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setDelta('')
    setReason('')
    setError('')
  }, [open, item])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!item) return
    const n = Number(delta)
    if (!n) {
      setError('Miqdor 0 bo‘lmasin (+ yoki −)')
      return
    }
    setError('')
    setSaving(true)
    try {
      await api.adjustStock(item.id, {
        delta_qty: n,
        reason: reason.trim() || null,
      })
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tuzatish xatosi')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Qoldiqni tuzatish" size="sm">
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <p className="text-sm text-slate-600">
          {item?.product_name}
          <span className="mt-1 block text-xs text-slate-500">
            Hozirgi qoldiq: {Number(item?.qty ?? 0).toLocaleString('uz-UZ')}
          </span>
        </p>
        <Input
          label="O‘zgarish (+ kirim, − chiqim)"
          type="number"
          step="0.001"
          value={delta}
          onChange={(e) => setDelta(e.target.value)}
          placeholder="Masalan: 10 yoki -3"
          required
        />
        <Input
          label="Sabab (ixtiyoriy)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Bekor
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saqlanmoqda...' : 'Tasdiqlash'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
