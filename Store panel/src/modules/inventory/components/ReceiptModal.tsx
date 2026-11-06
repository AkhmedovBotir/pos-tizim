import { useEffect, useState, type FormEvent } from 'react'
import { Package, Plus, Trash2 } from 'lucide-react'
import { api, catalogImageSrc, type CatalogProduct } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

type LineDraft = {
  key: string
  product: CatalogProduct
  qty: string
  buy_price: string
  sell_price: string
}

type ReceiptModalProps = {
  open: boolean
  onClose: () => void
  onSaved: () => void
}

export function ReceiptModal({ open, onClose, onSaved }: ReceiptModalProps) {
  const [note, setNote] = useState('')
  const [q, setQ] = useState('')
  const [results, setResults] = useState<CatalogProduct[]>([])
  const [lines, setLines] = useState<LineDraft[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setNote('')
    setQ('')
    setResults([])
    setLines([])
    setError('')
  }, [open])

  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => {
      if (!q.trim()) {
        setResults([])
        return
      }
      void api
        .searchCatalogProducts({ page: 1, page_size: 15, q: q.trim() })
        .then((data) => setResults(data.items))
        .catch(() => setResults([]))
    }, 300)
    return () => window.clearTimeout(t)
  }, [open, q])

  const addProduct = (p: CatalogProduct) => {
    if (lines.some((l) => l.product.id === p.id)) {
      setError('Bu mahsulot allaqachon qo‘shilgan')
      return
    }
    setError('')
    setLines((prev) => [
      ...prev,
      {
        key: `${p.id}-${Date.now()}`,
        product: p,
        qty: '1',
        buy_price: '',
        sell_price: '',
      },
    ])
    setQ('')
    setResults([])
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (lines.length === 0) {
      setError('Kamida 1 ta qator qo‘shing')
      return
    }
    setError('')
    setSaving(true)
    try {
      await api.createReceipt({
        note: note.trim() || null,
        supplier_id: null,
        lines: lines.map((l) => ({
          product_id: l.product.id,
          qty: Number(l.qty) || 0,
          buy_price: l.buy_price.trim() === '' ? null : Number(l.buy_price),
          sell_price: l.sell_price.trim() === '' ? null : Number(l.sell_price),
        })),
      })
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kirim xatosi')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Kirim hujjati"
      description="Mahsulotlar omborga qo‘shiladi / qoldiq oshadi"
    >
      <form className="max-h-[70vh] space-y-4 overflow-y-auto pr-1" onSubmit={(e) => void onSubmit(e)}>
        <Input label="Izoh" value={note} onChange={(e) => setNote(e.target.value)} />
        <Input
          label="Mahsulot qidirish"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nom yoki shtrix..."
        />
        {results.length > 0 ? (
          <ul className="max-h-36 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
            {results.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => addProduct(p)}
                  className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left text-sm hover:bg-slate-50 transition-colors"
                >
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center">
                    {p.images?.[0] ? (
                      <img
                        src={catalogImageSrc(p.images[0].url)}
                        alt={p.name}
                        className="h-full w-full object-contain p-0.5"
                      />
                    ) : (
                      <Package size={16} className="text-slate-300" />
                    )}
                  </div>
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{p.name}</span>
                  <Plus size={16} className="text-emerald-600 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {lines.length === 0 ? (
          <p className="text-sm text-slate-500">Qatorlar yo‘q — yuqoridan mahsulot qo‘shing.</p>
        ) : (
          <ul className="space-y-3">
            {lines.map((l) => (
              <li key={l.key} className="rounded-xl border border-slate-200 p-3">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-md border border-slate-100 bg-slate-50 flex items-center justify-center">
                      {l.product.images?.[0] ? (
                        <img
                          src={catalogImageSrc(l.product.images[0].url)}
                          alt={l.product.name}
                          className="h-full w-full object-contain p-0.5"
                        />
                      ) : (
                        <Package size={14} className="text-slate-300" />
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-800 truncate">{l.product.name}</p>
                  </div>
                  <button
                    type="button"
                    className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                    onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input
                    label="Miqdor"
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={l.qty}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x) => (x.key === l.key ? { ...x, qty: e.target.value } : x)),
                      )
                    }
                    required
                  />
                  <Input
                    label="Kirim narxi"
                    type="number"
                    min="0"
                    value={l.buy_price}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x) =>
                          x.key === l.key ? { ...x, buy_price: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  <Input
                    label="Sotish narxi"
                    type="number"
                    min="0"
                    value={l.sell_price}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x) =>
                          x.key === l.key ? { ...x, sell_price: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
        )}

        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Bekor
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saqlanmoqda...' : 'Kirimni saqlash'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
