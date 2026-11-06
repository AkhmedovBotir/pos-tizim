import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { PhoneInput } from '@/shared/ui/PhoneInput'
import { Image as ImageIcon, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import {
  api,
  catalogImageSrc,
  type PublicMarket,
  type PublicMarketProduct,
} from '@/shared/lib/api'

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 0 })
}

function num(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  return Number.isNaN(n) ? 0 : n
}

type CartLine = {
  stock_item_id: number
  name: string
  image_url?: string | null
  unit_price: number
  qty: number
}

export function PublicMarketPage() {
  const { slug = '' } = useParams()
  const [market, setMarket] = useState<PublicMarket | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<{ id: number; message: string } | null>(null)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (!slug) return
    setLoading(true)
    setError('')
    void api
      .getPublicMarket(slug)
      .then(setMarket)
      .catch((err) => setError(err instanceof Error ? err.message : 'Yuklanmadi'))
      .finally(() => setLoading(false))
  }, [slug])

  const products = useMemo(() => {
    if (!market) return []
    const term = q.trim().toLowerCase()
    if (!term) return market.products
    return market.products.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        (p.barcode || '').toLowerCase().includes(term),
    )
  }, [market, q])

  const cartCount = cart.reduce((s, l) => s + l.qty, 0)
  const cartTotal = cart.reduce((s, l) => s + l.qty * l.unit_price, 0)

  const addToCart = (p: PublicMarketProduct) => {
    setCart((prev) => {
      const existing = prev.find((x) => x.stock_item_id === p.stock_item_id)
      if (existing) {
        return prev.map((x) =>
          x.stock_item_id === p.stock_item_id ? { ...x, qty: x.qty + 1 } : x,
        )
      }
      return [
        ...prev,
        {
          stock_item_id: p.stock_item_id,
          name: p.name,
          image_url: p.image_url,
          unit_price: num(p.sell_price),
          qty: 1,
        },
      ]
    })
    setCartOpen(true)
  }

  const submit = async () => {
    if (!slug) return
    if (!name.trim()) {
      setFormError('Ismingizni yozing')
      return
    }
    if (cart.length === 0) {
      setFormError('Savat bo‘sh')
      return
    }
    setSending(true)
    setFormError('')
    try {
      const res = await api.placePublicMarketOrder(slug, {
        customer_name: name.trim(),
        customer_phone: phone.trim() || null,
        note: note.trim() || null,
        lines: cart.map((l) => ({ stock_item_id: l.stock_item_id, qty: l.qty })),
      })
      setDone({ id: res.reservation_id, message: res.message })
      setCart([])
      setCartOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Buyurtma xatosi')
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50 text-slate-600">
        Yuklanmoqda...
      </div>
    )
  }

  if (error || !market) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50 px-4 text-center">
        <div>
          <p className="text-lg font-semibold text-slate-900">Market topilmadi</p>
          <p className="mt-2 text-sm text-slate-500">{error || 'Link noto‘g‘ri'}</p>
        </div>
      </div>
    )
  }

  const tpl = market.template || 'classic'

  return (
    <div
      className={
        tpl === 'modern'
          ? 'min-h-screen bg-slate-950 text-slate-100'
          : 'min-h-screen bg-[#f6f7f4] text-slate-900'
      }
    >
      {/* Header */}
      <header
        className={
          tpl === 'modern'
            ? 'border-b border-white/10 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 px-4 py-10 md:px-8'
            : tpl === 'compact'
              ? 'border-b border-slate-200 bg-white px-4 py-5 md:px-6'
              : 'border-b border-emerald-100 bg-white px-4 py-8 md:px-8'
        }
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-4">
          <div>
            <p
              className={
                tpl === 'modern'
                  ? 'text-xs tracking-[0.2em] text-emerald-300/80 uppercase'
                  : 'text-xs tracking-wide text-emerald-700 uppercase'
              }
            >
              Online market
            </p>
            <h1
              className={
                tpl === 'modern'
                  ? 'mt-2 font-serif text-4xl font-semibold tracking-tight text-white md:text-5xl'
                  : 'mt-1 text-3xl font-semibold tracking-tight text-slate-900'
              }
            >
              {market.title}
            </h1>
            {market.tagline ? (
              <p
                className={
                  tpl === 'modern'
                    ? 'mt-2 max-w-xl text-slate-300'
                    : 'mt-1 max-w-xl text-slate-600'
                }
              >
                {market.tagline}
              </p>
            ) : null}
            {market.welcome_text ? (
              <p className="mt-3 max-w-xl text-sm opacity-80">{market.welcome_text}</p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-3 text-sm opacity-80">
              {market.phone ? <span>{market.phone}</span> : null}
              {market.address ? <span>{market.address}</span> : null}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className={
              tpl === 'modern'
                ? 'inline-flex items-center gap-2 rounded-full bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-slate-900'
                : 'inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white'
            }
          >
            <ShoppingBag size={16} />
            Savat · {cartCount}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 md:px-8">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Mahsulot qidirish..."
          className={
            tpl === 'modern'
              ? 'mb-6 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-emerald-400/50'
              : 'mb-6 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
          }
        />

        {done ? (
          <div
            className={
              tpl === 'modern'
                ? 'mb-6 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200'
                : 'mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800'
            }
          >
            <p className="font-medium">Buyurtma #{done.id}</p>
            <p className="mt-1 opacity-90">{done.message}</p>
          </div>
        ) : null}

        {products.length === 0 ? (
          <p className="py-16 text-center text-sm opacity-60">Mahsulot yo‘q</p>
        ) : tpl === 'compact' ? (
          <ul className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {products.map((p) => (
              <li key={p.stock_item_id} className="flex items-center gap-3 px-4 py-3">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
                  {p.image_url ? (
                    <img
                      src={catalogImageSrc(p.image_url)}
                      alt={p.name}
                      className="h-full w-full object-contain p-1"
                      loading="lazy"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-slate-300">
                      <ImageIcon size={20} />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{p.name}</p>
                  <p className="text-sm text-emerald-700">{money(num(p.sell_price))} so‘m</p>
                </div>
                <button
                  type="button"
                  onClick={() => addToCart(p)}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  + Qo‘shish
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div
            className={
              tpl === 'modern'
                ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
                : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
            }
          >
            {products.map((p) => (
              <article
                key={p.stock_item_id}
                className={
                  tpl === 'modern'
                    ? 'flex flex-col rounded-3xl border border-white/10 bg-white/5 p-5'
                    : 'flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/40'
                }
              >
                <div
                  className={
                    tpl === 'modern'
                      ? 'mb-4 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500/10 to-slate-800'
                      : 'mb-3 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-slate-50 border border-slate-100'
                  }
                >
                  {p.image_url ? (
                    <img
                      src={catalogImageSrc(p.image_url)}
                      alt={p.name}
                      className="h-full w-full object-contain p-3 transition duration-300 hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="grid place-items-center text-slate-300">
                      <ImageIcon size={36} />
                    </div>
                  )}
                </div>
                <h2
                  className={
                    tpl === 'modern'
                      ? 'text-lg font-medium text-white line-clamp-2'
                      : 'text-base font-semibold text-slate-900 line-clamp-2'
                  }
                >
                  {p.name}
                </h2>
                <p
                  className={
                    tpl === 'modern'
                      ? 'mt-1 text-emerald-300'
                      : 'mt-1 text-emerald-700'
                  }
                >
                  {money(num(p.sell_price))} so‘m
                </p>
                {market.show_stock_qty && p.qty != null ? (
                  <p className="mt-1 text-xs opacity-50">Qoldiq: {num(p.qty)}</p>
                ) : null}
                <button
                  type="button"
                  onClick={() => addToCart(p)}
                  className={
                    tpl === 'modern'
                      ? 'mt-4 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100'
                      : 'mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700'
                  }
                >
                  Savatga
                </button>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Cart drawer */}
      {cartOpen ? (
        <div className="fixed inset-0 z-40 flex justify-end">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => setCartOpen(false)}
            aria-label="Yopish"
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
              <h2 className="text-lg font-semibold">Savat</h2>
              <button type="button" className="text-sm text-slate-500" onClick={() => setCartOpen(false)}>
                Yopish
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {cart.length === 0 ? (
                <p className="text-sm text-slate-500">Savat bo‘sh</p>
              ) : (
                cart.map((l) => (
                  <div key={l.stock_item_id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {l.image_url ? (
                          <img
                            src={catalogImageSrc(l.image_url)}
                            alt={l.name}
                            className="h-10 w-10 shrink-0 rounded-lg border border-slate-100 object-contain p-0.5 bg-slate-50"
                          />
                        ) : null}
                        <p className="text-sm font-medium truncate">{l.name}</p>
                      </div>
                      <button
                        type="button"
                        className="text-rose-600 p-1 hover:bg-rose-50 rounded"
                        onClick={() =>
                          setCart((prev) => prev.filter((x) => x.stock_item_id !== l.stock_item_id))
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {money(l.unit_price)} × {l.qty} = {money(l.unit_price * l.qty)}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        className="rounded-lg border border-slate-200 p-1"
                        onClick={() =>
                          setCart((prev) =>
                            prev
                              .map((x) =>
                                x.stock_item_id === l.stock_item_id
                                ? { ...x, qty: Math.max(0, x.qty - 1) }
                                : x,
                              )
                              .filter((x) => x.qty > 0),
                          )
                        }
                      >
                        <Minus size={14} />
                      </button>
                      <span className="text-sm font-medium">{l.qty}</span>
                      <button
                        type="button"
                        className="rounded-lg border border-slate-200 p-1"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((x) =>
                              x.stock_item_id === l.stock_item_id
                                ? { ...x, qty: x.qty + 1 }
                                : x,
                            ),
                          )
                        }
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}

              {cart.length > 0 ? (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium">Ism *</span>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
                    />
                  </label>
                  <PhoneInput
                    label="Telefon"
                    value={phone}
                    onChange={setPhone}
                    required
                  />
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium">Izoh</span>
                    <input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
                    />
                  </label>
                </div>
              ) : null}
              {formError ? (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>
              ) : null}
            </div>
            <div className="border-t border-slate-100 p-4">
              <p className="mb-3 flex justify-between text-sm font-semibold">
                <span>Jami</span>
                <span>{money(cartTotal)} so‘m</span>
              </p>
              <button
                type="button"
                disabled={sending || cart.length === 0}
                onClick={() => void submit()}
                className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {sending ? 'Yuborilmoqda...' : 'Buyurtma berish'}
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  )
}
