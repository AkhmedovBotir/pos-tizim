import { useEffect, useState, type FormEvent } from 'react'
import { Package } from 'lucide-react'
import { api, catalogImageSrc, type CatalogProduct } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

type AddStockModalProps = {
  open: boolean
  onClose: () => void
  onSaved: () => void
}

export function AddStockModal({ open, onClose, onSaved }: AddStockModalProps) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<CatalogProduct[]>([])
  const [selected, setSelected] = useState<CatalogProduct | null>(null)
  const [sellPrice, setSellPrice] = useState('')
  const [buyPrice, setBuyPrice] = useState('')
  const [minQty, setMinQty] = useState('0')
  const [qty, setQty] = useState('0')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setSelected(null)
    setSellPrice('')
    setBuyPrice('')
    setMinQty('0')
    setQty('0')
    setQ('')
    setResults([])
  }, [open])

  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => {
      if (!q.trim()) {
        setResults([])
        return
      }
      setSearching(true)
      void api
        .searchCatalogProducts({ page: 1, page_size: 20, q: q.trim() })
        .then((data) => setResults(data.items))
        .catch(() => setResults([]))
        .finally(() => setSearching(false))
    }, 300)
    return () => window.clearTimeout(t)
  }, [open, q])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!selected) {
      setError('Katalogdan mahsulot tanlang')
      return
    }
    setError('')
    setSaving(true)
    try {
      await api.linkStockProduct({
        product_id: selected.id,
        sell_price: Number(sellPrice) || 0,
        buy_price: buyPrice.trim() === '' ? null : Number(buyPrice),
        min_qty: Number(minQty) || 0,
        qty: Number(qty) || 0,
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
    <Modal
      open={open}
      onClose={onClose}
      title="Mahsulotni omborga qo‘shish"
      description="Platforma katalogidan tanlang, kirim va sotish narxini belgilang"
    >
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <Input
          label="Katalogdan qidirish"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nom, MXIK yoki shtrix-kod..."
        />
        {searching ? <p className="text-xs text-slate-500">Qidirilmoqda...</p> : null}
        {results.length > 0 ? (
          <ul className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
            {results.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelected(p)}
                  className={`flex w-full items-center gap-3 rounded-lg p-2 text-left text-sm ${
                    selected?.id === p.id
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center">
                    {p.images?.[0] ? (
                      <img
                        src={catalogImageSrc(p.images[0].url)}
                        alt={p.name}
                        className="h-full w-full object-contain p-0.5"
                      />
                    ) : (
                      <Package size={18} className="text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="font-medium block truncate">{p.name}</span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      {p.mxik_code}
                      {p.barcode ? ` · ${p.barcode}` : ''}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {selected ? (
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-2.5 text-sm text-slate-700">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white flex items-center justify-center">
              {selected.images?.[0] ? (
                <img
                  src={catalogImageSrc(selected.images[0].url)}
                  alt={selected.name}
                  className="h-full w-full object-contain p-0.5"
                />
              ) : (
                <Package size={18} className="text-slate-300" />
              )}
            </div>
            <div className="min-w-0">
              <span className="text-xs text-slate-500 block">Tanlangan mahsulot:</span>
              <span className="font-medium text-slate-900 block truncate">{selected.name}</span>
            </div>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Kirim narxi"
            type="number"
            min="0"
            step="1"
            value={buyPrice}
            onChange={(e) => setBuyPrice(e.target.value)}
          />
          <Input
            label="Sotish narxi *"
            type="number"
            min="0"
            step="1"
            value={sellPrice}
            onChange={(e) => setSellPrice(e.target.value)}
            required
          />
          <Input
            label="Boshlang‘ich qoldiq"
            type="number"
            min="0"
            step="0.001"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
          <Input
            label="Min qoldiq"
            type="number"
            min="0"
            step="0.001"
            value={minQty}
            onChange={(e) => setMinQty(e.target.value)}
          />
        </div>

        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Bekor
          </Button>
          <Button type="submit" disabled={saving || !selected}>
            {saving ? 'Saqlanmoqda...' : 'Qo‘shish'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
