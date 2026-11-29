import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import {
  api,
  type AgentDraft,
  type AgentDraftLineUpdate,
  type CatalogProduct,
} from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

type LineEdit = {
  key: string
  product_id: number | null
  product_name: string
  product_barcode: string
  qty: string
  buy_price: string
  sell_price: string
}

type Props = {
  draft: AgentDraft | null
  open: boolean
  onClose: () => void
  onChanged: () => void
}

function num(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  return Number.isNaN(n) ? 0 : n
}

export function AgentDraftModal({ draft, open, onClose, onChanged }: Props) {
  const [lines, setLines] = useState<LineEdit[]>([])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [productQ, setProductQ] = useState('')
  const [productHits, setProductHits] = useState<CatalogProduct[]>([])
  const [linkLineKey, setLinkLineKey] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !draft) return
    setNote(draft.note || '')
    const mapped = (draft.lines || []).map((ln, i) => ({
      key: String(ln.id || i),
      product_id: ln.product_id,
      product_name: ln.product_name,
      product_barcode: ln.product_barcode || '',
      qty: String(ln.qty ?? ''),
      buy_price: ln.buy_price == null ? '' : String(ln.buy_price),
      sell_price: ln.sell_price == null ? '' : String(ln.sell_price),
    }))
    setLines(mapped)
    setError('')
    setLinkLineKey(null)
    setProductHits([])
    setProductQ('')

    // product_id yo‘q qatorlarni avtomatik katalogga yaqinlashtirish
    void (async () => {
      const next = [...mapped]
      let changed = false
      for (let i = 0; i < next.length; i++) {
        const ln = next[i]
        if (ln.product_id || !ln.product_name.trim()) continue
        try {
          const res = await api.matchAgentProduct(ln.product_name, 5)
          const best = res.items?.[0]
          if (best && (best.match_score ?? 0) >= 0.45) {
            next[i] = {
              ...ln,
              product_id: best.id,
              product_name: best.name,
              product_barcode: best.barcode || '',
            }
            changed = true
          }
        } catch {
          /* ignore */
        }
      }
      if (changed) setLines(next)
    })()
  }, [open, draft])

  useEffect(() => {
    if (!linkLineKey) return
    const t = window.setTimeout(() => {
      void (async () => {
        if (!productQ.trim()) {
          setProductHits([])
          return
        }
        try {
          const matched = await api.matchAgentProduct(productQ.trim(), 8)
          if (matched.items?.length) {
            setProductHits(
              matched.items.map((m) => ({
                id: m.id,
                name: m.name,
                barcode: m.barcode,
              })) as CatalogProduct[],
            )
            return
          }
          const page = await api.searchCatalogProducts({
            page: 1,
            page_size: 8,
            q: productQ.trim(),
          })
          setProductHits(page.items || [])
        } catch {
          setProductHits([])
        }
      })()
    }, 250)
    return () => window.clearTimeout(t)
  }, [productQ, linkLineKey])

  if (!draft) return null

  const toPayloadLines = (): AgentDraftLineUpdate[] =>
    lines.map((ln, i) => ({
      product_id: ln.product_id,
      product_name: ln.product_name.trim() || 'Mahsulot',
      product_barcode: ln.product_barcode.trim() || null,
      qty: num(ln.qty) || 1,
      buy_price: ln.buy_price.trim() === '' ? null : num(ln.buy_price),
      sell_price: ln.sell_price.trim() === '' ? null : num(ln.sell_price),
      sort_order: i,
    }))

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await api.updateAgentDraft(draft.id, { note: note.trim() || null, lines: toPayloadLines() })
      onChanged()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlanmadi')
    } finally {
      setBusy(false)
    }
  }

  const approve = async () => {
    setBusy(true)
    setError('')
    try {
      await api.updateAgentDraft(draft.id, { note: note.trim() || null, lines: toPayloadLines() })
      await api.approveAgentDraft(draft.id)
      onChanged()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Qabul qilinmadi')
    } finally {
      setBusy(false)
    }
  }

  const reject = async () => {
    setBusy(true)
    setError('')
    try {
      await api.rejectAgentDraft(draft.id)
      onChanged()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bekor qilinmadi')
    } finally {
      setBusy(false)
    }
  }

  const pending = draft.status === 'pending'

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Bot kirim #${draft.id}`}
      description={`${draft.input_mode} · @${draft.telegram_username || '—'} · ${draft.status}`}
    >
      <div className="space-y-3">
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Izoh</span>
          <Input value={note} onChange={(e) => setNote(e.target.value)} disabled={!pending} />
        </label>

        <div className="space-y-2">
          {lines.map((ln) => (
            <div
              key={ln.key}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-800">{ln.product_name}</p>
                {pending ? (
                  <Button
                    type="button"
                    variant="secondary"
                    className="!px-2.5 !py-1 text-xs"
                    onClick={() => {
                      setLinkLineKey(ln.key)
                      setProductQ(ln.product_name)
                    }}
                  >
                    <Search size={12} />
                    Bog‘lash
                  </Button>
                ) : null}
              </div>
              <p className="text-[11px] text-slate-500">
                product_id: {ln.product_id ?? '—'}
                {ln.product_barcode ? ` · ${ln.product_barcode}` : ''}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <label className="block text-xs text-slate-500">
                  Miqdor
                  <Input
                    className="mt-1"
                    value={ln.qty}
                    disabled={!pending}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x) => (x.key === ln.key ? { ...x, qty: e.target.value } : x)),
                      )
                    }
                    placeholder="Miqdor"
                  />
                </label>
                <label className="block text-xs text-slate-500">
                  Kirim narxi
                  <Input
                    className="mt-1"
                    value={ln.buy_price}
                    disabled={!pending}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x) =>
                          x.key === ln.key ? { ...x, buy_price: e.target.value } : x,
                        ),
                      )
                    }
                    placeholder="Olish"
                  />
                </label>
                <label className="block text-xs text-slate-500">
                  Sotish narxi
                  <Input
                    className="mt-1"
                    value={ln.sell_price}
                    disabled={!pending}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x) =>
                          x.key === ln.key ? { ...x, sell_price: e.target.value } : x,
                        ),
                      )
                    }
                    placeholder="Panelda kiriting"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>

        {linkLineKey ? (
          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3 space-y-2">
            <Input
              value={productQ}
              onChange={(e) => setProductQ(e.target.value)}
              placeholder="Katalogdan qidirish..."
            />
            <div className="max-h-40 overflow-y-auto space-y-1">
              {productHits.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-white"
                  onClick={() => {
                    setLines((prev) =>
                      prev.map((x) =>
                        x.key === linkLineKey
                          ? {
                              ...x,
                              product_id: p.id,
                              product_name: p.name,
                              product_barcode: p.barcode || '',
                            }
                          : x,
                      ),
                    )
                    setLinkLineKey(null)
                    setProductHits([])
                  }}
                >
                  {p.name}
                  <span className="ml-2 text-xs text-slate-500">{p.barcode || ''}</span>
                </button>
              ))}
            </div>
            <Button type="button" variant="secondary" onClick={() => setLinkLineKey(null)}>
              Yopish
            </Button>
          </div>
        ) : null}

        {error ? <p className="text-sm text-rose-600">{error}</p> : null}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Yopish
          </Button>
          {pending ? (
            <>
              <Button variant="secondary" disabled={busy} onClick={() => void save()}>
                Saqlash
              </Button>
              <Button variant="danger" disabled={busy} onClick={() => void reject()}>
                Bekor qilish
              </Button>
              <Button disabled={busy} onClick={() => void approve()}>
                Qabul qilish
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </Modal>
  )
}
