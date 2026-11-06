import { useEffect, useState, type FormEvent } from 'react'
import { api, type StockItem } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

type EditStockModalProps = {
  open: boolean
  item: StockItem | null
  onClose: () => void
  onSaved: () => void
}

export function EditStockModal({ open, item, onClose, onSaved }: EditStockModalProps) {
  const [sellPrice, setSellPrice] = useState('')
  const [buyPrice, setBuyPrice] = useState('')
  const [minQty, setMinQty] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !item) return
    setError('')
    setSellPrice(String(item.sell_price ?? ''))
    setBuyPrice(item.buy_price == null ? '' : String(item.buy_price))
    setMinQty(String(item.min_qty ?? '0'))
    setIsActive(item.is_active)
  }, [open, item])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!item) return
    setError('')
    setSaving(true)
    try {
      await api.updateStockItem(item.id, {
        sell_price: Number(sellPrice) || 0,
        buy_price: buyPrice.trim() === '' ? null : Number(buyPrice),
        min_qty: Number(minQty) || 0,
        is_active: isActive,
      })
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Ombor yozuvini tahrirlash" size="sm">
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <p className="text-sm text-slate-600">
          <span className="font-medium text-slate-900">{item?.product_name}</span>
        </p>
        <Input
          label="Kirim narxi"
          type="number"
          min="0"
          value={buyPrice}
          onChange={(e) => setBuyPrice(e.target.value)}
        />
        <Input
          label="Sotish narxi"
          type="number"
          min="0"
          value={sellPrice}
          onChange={(e) => setSellPrice(e.target.value)}
          required
        />
        <Input
          label="Min qoldiq"
          type="number"
          min="0"
          step="0.001"
          value={minQty}
          onChange={(e) => setMinQty(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-emerald-600"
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
