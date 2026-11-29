import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import {
  catalogImageSrc,
  fetchPublicMarket,
  placePublicMarketOrder,
  type MarketProduct,
  type MarketPublic,
} from '@/shared/lib/api'
import { LanguageSwitcher } from '@/shared/ui/LanguageSwitcher'

type CartLine = {
  stock_item_id: number
  name: string
  sell_price: number
  qty: number
  max_qty: number | null
  image_url: string | null
}

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 0 })
}

function num(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  return Number.isNaN(n) ? 0 : n
}

export function PublicMarketPage() {
  const { t } = useTranslation('pages')
  const { slug = '' } = useParams<{ slug: string }>()
  const [store, setStore] = useState<MarketPublic | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState('')
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (!slug) {
      setError(t('reservations.market.badLink', { defaultValue: 'Havola noto‘g‘ri' }))
      setLoading(false)
      return
    }
    let alive = true
    setLoading(true)
    setError('')
    void fetchPublicMarket(slug)
      .then((data) => {
        if (alive) setStore(data)
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : 'Yuklanmadi')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [slug, t])

  const products = useMemo(() => {
    const list = store?.products || []
    const term = q.trim().toLowerCase()
    if (!term) return list
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        (p.barcode || '').toLowerCase().includes(term),
    )
  }, [store, q])

  const cartTotal = cart.reduce((s, l) => s + l.sell_price * l.qty, 0)
  const cartQty = (id: number) =>
    cart.find((x) => x.stock_item_id === id)?.qty ?? 0

  function addToCart(p: MarketProduct) {
    setSuccess('')
    setFormError('')
    const price = num(p.sell_price)
    const maxQty = p.qty != null ? num(p.qty) : null
    setCart((prev) => {
      const existing = prev.find((x) => x.stock_item_id === p.stock_item_id)
      if (existing) {
        const nextQty = existing.qty + 1
        if (maxQty != null && nextQty > maxQty) return prev
        return prev.map((x) =>
          x.stock_item_id === p.stock_item_id ? { ...x, qty: nextQty } : x,
        )
      }
      return [
        ...prev,
        {
          stock_item_id: p.stock_item_id,
          name: p.name,
          sell_price: price,
          qty: 1,
          max_qty: maxQty,
          image_url: p.image_url,
        },
      ]
    })
  }

  function setLineQty(id: number, qty: number, product?: MarketProduct) {
    setSuccess('')
    setFormError('')
    setCart((prev) => {
      const existing = prev.find((x) => x.stock_item_id === id)
      if (!existing) {
        if (!product || qty <= 0) return prev
        const maxQty = product.qty != null ? num(product.qty) : null
        const qn = maxQty != null ? Math.min(qty, maxQty) : qty
        if (qn <= 0) return prev
        return [
          ...prev,
          {
            stock_item_id: product.stock_item_id,
            name: product.name,
            sell_price: num(product.sell_price),
            qty: qn,
            max_qty: maxQty,
            image_url: product.image_url,
          },
        ]
      }
      return prev
        .map((l) => {
          if (l.stock_item_id !== id) return l
          let qn = Math.max(0, qty)
          if (l.max_qty != null) qn = Math.min(qn, l.max_qty)
          return { ...l, qty: qn }
        })
        .filter((l) => l.qty > 0)
    })
  }

  function renderQtyStepper(
    product: MarketProduct,
    opts: { dark?: boolean; fullWidth?: boolean } = {},
  ) {
    const { dark = false, fullWidth = false } = opts
    const qty = cartQty(product.stock_item_id)
    const maxQty = product.qty != null ? num(product.qty) : null
    const atMax = maxQty != null && qty >= maxQty
    const btn = dark
      ? 'inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-zinc-600 bg-zinc-800 text-zinc-100 hover:bg-zinc-700 disabled:opacity-40'
      : 'inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-40'
    const wrap = fullWidth
      ? 'mt-3 flex w-full items-center justify-center gap-3'
      : 'flex items-center gap-2'

    if (qty <= 0) {
      return (
        <button
          type="button"
          onClick={() => addToCart(product)}
          className={
            fullWidth
              ? 'mt-3 w-full rounded-xl bg-emerald-600 py-2 text-sm font-medium text-white hover:bg-emerald-700'
              : 'rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700'
          }
        >
          {t('reservations.market.add', {
            defaultValue: fullWidth ? 'Savatga' : '+',
          })}
        </button>
      )
    }

    return (
      <div className={wrap}>
        <button
          type="button"
          aria-label="-"
          className={btn}
          onClick={() => setLineQty(product.stock_item_id, qty - 1, product)}
        >
          <Minus size={16} strokeWidth={2.5} />
        </button>
        <span
          className={`min-w-8 text-center text-sm font-semibold tabular-nums ${
            dark ? 'text-zinc-100' : 'text-slate-900'
          }`}
        >
          {qty}
        </span>
        <button
          type="button"
          aria-label="+"
          className={btn}
          disabled={atMax}
          onClick={() => setLineQty(product.stock_item_id, qty + 1, product)}
        >
          <Plus size={16} strokeWidth={2.5} />
        </button>
      </div>
    )
  }

  async function submitOrder() {
    setFormError('')
    setSuccess('')
    if (!firstName.trim() || !lastName.trim() || !phone.trim()) {
      setFormError(
        t('reservations.market.formRequired', {
          defaultValue: 'Ism, familiya va telefon majburiy',
        }),
      )
      return
    }
    if (cart.length === 0) {
      setFormError(
        t('reservations.market.cartEmpty', { defaultValue: 'Savat bo‘sh' }),
      )
      return
    }
    setSubmitting(true)
    try {
      const res = await placePublicMarketOrder(slug, {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        customer_phone: phone.trim(),
        note: note.trim() || null,
        lines: cart.map((l) => ({
          stock_item_id: l.stock_item_id,
          qty: l.qty,
        })),
      })
      setSuccess(res.message || t('reservations.market.orderOk', { defaultValue: 'Buyurtma yuborildi' }))
      setCart([])
      setNote('')
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Xato')
    } finally {
      setSubmitting(false)
    }
  }

  const template = (store?.template || 'classic') as string
  const shellClass =
    template === 'modern'
      ? 'min-h-dvh bg-zinc-950 text-zinc-100'
      : template === 'gallery'
        ? 'min-h-dvh bg-amber-50/80 text-stone-900'
        : template === 'minimal'
          ? 'min-h-dvh bg-white text-slate-900'
          : template === 'compact'
            ? 'min-h-dvh bg-slate-100 text-slate-900'
            : 'min-h-dvh bg-stone-100 text-slate-900'

  if (loading) {
    return (
      <div className={`${shellClass} flex items-center justify-center p-6`}>
        <p className="text-sm opacity-70">{t('common:loading')}</p>
      </div>
    )
  }

  if (error || !store) {
    return (
      <div className={`${shellClass} flex items-center justify-center p-6`}>
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error || 'Topilmadi'}
        </p>
      </div>
    )
  }

  return (
    <div className={shellClass}>
      <header
        className={
          template === 'modern'
            ? 'border-b border-zinc-800 bg-zinc-900/80 px-4 py-6'
            : template === 'minimal'
              ? 'border-b border-slate-100 px-4 py-5'
              : 'border-b border-stone-200/80 bg-white/80 px-4 py-5 backdrop-blur'
        }
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-3">
          <div>
            <h1
              className={
                template === 'modern'
                  ? 'text-2xl font-semibold tracking-tight text-white sm:text-3xl'
                  : 'text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl'
              }
            >
              {store.title}
            </h1>
            {store.tagline ? (
              <p className="mt-1 text-sm opacity-70">{store.tagline}</p>
            ) : null}
            {store.welcome_text ? (
              <p className="mt-2 max-w-xl text-sm opacity-80">{store.welcome_text}</p>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-3 text-xs opacity-60">
              {store.phone ? <span>{store.phone}</span> : null}
              {store.address ? <span>{store.address}</span> : null}
            </div>
          </div>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_20rem]">
        <section>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('reservations.market.search', {
              defaultValue: 'Qidiruv...',
            })}
            className={
              template === 'modern'
                ? 'mb-4 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-500'
                : 'mb-4 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500'
            }
          />

          {products.length === 0 ? (
            <p className="text-sm opacity-60">
              {t('reservations.market.noProducts', {
                defaultValue: 'Mahsulot yo‘q',
              })}
            </p>
          ) : template === 'compact' ? (
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {products.map((p) => (
                <li
                  key={p.stock_item_id}
                  className="flex items-center gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      {money(num(p.sell_price))} so‘m
                      {store.show_stock_qty && p.qty != null
                        ? ` · ${num(p.qty)}`
                        : ''}
                    </p>
                  </div>
                  {renderQtyStepper(p)}
                </li>
              ))}
            </ul>
          ) : template === 'gallery' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {products.map((p) => (
                <article
                  key={p.stock_item_id}
                  className="overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-sm"
                >
                  <div className="aspect-[4/3] bg-amber-100/50">
                    {p.image_url ? (
                      <img
                        src={catalogImageSrc(p.image_url)}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="p-3">
                    <h3 className="line-clamp-2 text-sm font-medium">{p.name}</h3>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {money(num(p.sell_price))}
                      </span>
                      {renderQtyStepper(p)}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : template === 'minimal' ? (
            <div className="space-y-2">
              {products.map((p) => (
                <div
                  key={p.stock_item_id}
                  className="flex items-center justify-between gap-3 border-b border-slate-100 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      {money(num(p.sell_price))} so‘m
                    </p>
                  </div>
                  {renderQtyStepper(p)}
                </div>
              ))}
            </div>
          ) : (
            <div
              className={
                template === 'modern'
                  ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
                  : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3'
              }
            >
              {products.map((p) => (
                <article
                  key={p.stock_item_id}
                  className={
                    template === 'modern'
                      ? 'overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900'
                      : 'overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm'
                  }
                >
                  <div
                    className={
                      template === 'modern'
                        ? 'aspect-square bg-zinc-800'
                        : 'aspect-square bg-stone-100'
                    }
                  >
                    {p.image_url ? (
                      <img
                        src={catalogImageSrc(p.image_url)}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="p-3">
                    <h3 className="line-clamp-2 text-sm font-medium">{p.name}</h3>
                    <p className="mt-1 text-sm font-semibold">
                      {money(num(p.sell_price))} so‘m
                    </p>
                    {store.show_stock_qty && p.qty != null ? (
                      <p className="text-xs opacity-60">{num(p.qty)} dona</p>
                    ) : null}
                    {renderQtyStepper(p, {
                      dark: template === 'modern',
                      fullWidth: true,
                    })}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <aside
          className={
            template === 'modern'
              ? 'h-fit rounded-2xl border border-zinc-800 bg-zinc-900 p-4 lg:sticky lg:top-4'
              : 'h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-4'
          }
        >
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <ShoppingBag size={16} />
            {t('reservations.market.cart', { defaultValue: 'Savat' })}
            {cart.length ? (
              <span className="rounded-full bg-emerald-100 px-2 text-xs text-emerald-800">
                {cart.reduce((s, l) => s + l.qty, 0)}
              </span>
            ) : null}
          </h2>

          {cart.length === 0 ? (
            <p className="mb-4 text-xs opacity-60">
              {t('reservations.market.cartHint', {
                defaultValue: 'Mahsulot qo‘shing',
              })}
            </p>
          ) : (
            <ul className="mb-4 max-h-48 space-y-2 overflow-y-auto">
              {cart.map((l) => (
                <li key={l.stock_item_id} className="text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 flex-1 text-xs">{l.name}</p>
                    <button
                      type="button"
                      onClick={() => setLineQty(l.stock_item_id, 0)}
                      className="text-rose-500"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="-"
                        className={
                          template === 'modern'
                            ? 'inline-flex size-8 items-center justify-center rounded-lg border border-zinc-600 bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                            : 'inline-flex size-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                        }
                        onClick={() => setLineQty(l.stock_item_id, l.qty - 1)}
                      >
                        <Minus size={15} strokeWidth={2.5} />
                      </button>
                      <span className="min-w-7 text-center text-sm font-semibold tabular-nums">
                        {l.qty}
                      </span>
                      <button
                        type="button"
                        aria-label="+"
                        disabled={l.max_qty != null && l.qty >= l.max_qty}
                        className={
                          template === 'modern'
                            ? 'inline-flex size-8 items-center justify-center rounded-lg border border-zinc-600 bg-zinc-800 text-zinc-100 hover:bg-zinc-700 disabled:opacity-40'
                            : 'inline-flex size-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-40'
                        }
                        onClick={() => setLineQty(l.stock_item_id, l.qty + 1)}
                      >
                        <Plus size={15} strokeWidth={2.5} />
                      </button>
                    </div>
                    <span className="text-xs font-medium">
                      {money(l.sell_price * l.qty)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="mb-3 text-sm font-semibold">
            {t('reservations.market.total', { defaultValue: 'Jami' })}:{' '}
            {money(cartTotal)} so‘m
          </p>

          <div className="space-y-2">
            <input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder={t('reservations.market.firstName', {
                defaultValue: 'Ism *',
              })}
              className={inputClass(template)}
            />
            <input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder={t('reservations.market.lastName', {
                defaultValue: 'Familiya *',
              })}
              className={inputClass(template)}
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t('reservations.market.phoneReq', {
                defaultValue: 'Telefon *',
              })}
              className={inputClass(template)}
            />
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('reservations.market.note', {
                defaultValue: 'Izoh (ixtiyoriy)',
              })}
              rows={2}
              className={inputClass(template)}
            />
          </div>

          {formError ? (
            <p className="mt-2 rounded-lg bg-rose-50 px-2 py-1.5 text-xs text-rose-700">
              {formError}
            </p>
          ) : null}
          {success ? (
            <p className="mt-2 rounded-lg bg-emerald-50 px-2 py-1.5 text-xs text-emerald-800">
              {success}
            </p>
          ) : null}

          <button
            type="button"
            disabled={submitting}
            onClick={() => void submitOrder()}
            className="mt-3 w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting
              ? t('common:saving')
              : t('reservations.market.order', { defaultValue: 'Bron qilish' })}
          </button>
        </aside>
      </main>
    </div>
  )
}

function inputClass(template: string) {
  return template === 'modern'
    ? 'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-white outline-none focus:border-emerald-500'
    : 'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-emerald-500'
}
