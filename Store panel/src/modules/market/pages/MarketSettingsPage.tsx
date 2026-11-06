import { useEffect, useEffectEvent, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Check, Copy, ExternalLink, RefreshCw, Store } from 'lucide-react'
import {
  api,
  type MarketSettings,
  type MarketTemplateInfo,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { detectPlatform } from '@/shared/lib/platform'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { PhoneInput } from '@/shared/ui/PhoneInput'

const MODULE_ID = '26'

export function MarketSettingsPage() {
  const { hasModule, tenant } = useAuth()
  const allowed = hasModule(MODULE_ID)
  const [suggesting, setSuggesting] = useState(false)

  const [templates, setTemplates] = useState<MarketTemplateInfo[]>([])
  const [form, setForm] = useState({
    is_enabled: false,
    slug: '',
    template: 'classic',
    title: '',
    tagline: '',
    phone: '',
    address: '',
    welcome_text: '',
    auto_confirm: false,
    show_stock_qty: false,
  })
  const [publicPath, setPublicPath] = useState<string | null>(null)
  const [slugOk, setSlugOk] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)

  const load = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const [s, t] = await Promise.all([
        api.getMarketSettings(),
        api.getMarketTemplates(),
      ])
      setTemplates(t)
      applySettings(s)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  const applySettings = (s: MarketSettings) => {
    setForm({
      is_enabled: s.is_enabled,
      slug: s.slug ?? '',
      template: s.template || 'classic',
      title: s.title ?? '',
      tagline: s.tagline ?? '',
      phone: s.phone ?? '',
      address: s.address ?? '',
      welcome_text: s.welcome_text ?? '',
      auto_confirm: s.auto_confirm,
      show_stock_qty: s.show_stock_qty,
    })
    setPublicPath(s.public_path)
  }

  useEffect(() => {
    if (!allowed) return
    void load()
  }, [allowed])

  useEffect(() => {
    if (!allowed || !form.slug.trim()) {
      setSlugOk(null)
      return
    }
    const t = window.setTimeout(() => {
      void api
        .checkMarketSlug(form.slug.trim())
        .then((r) => setSlugOk(r.available))
        .catch(() => setSlugOk(null))
    }, 400)
    return () => window.clearTimeout(t)
  }, [allowed, form.slug])

  const suggestFromStoreName = async () => {
    setSuggesting(true)
    setError('')
    try {
      const s = await api.suggestMarketSlug()
      applySettings(s)
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Slug yaratilmadi')
    } finally {
      setSuggesting(false)
    }
  }

  const save = async () => {
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      const s = await api.updateMarketSettings({
        is_enabled: form.is_enabled,
        slug: form.slug.trim() || null,
        template: form.template,
        title: form.title.trim() || null,
        tagline: form.tagline.trim() || null,
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        welcome_text: form.welcome_text.trim() || null,
        auto_confirm: form.auto_confirm,
        show_stock_qty: form.show_stock_qty,
      })
      applySettings(s)
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const marketUrl = (() => {
    if (!publicPath || typeof window === 'undefined') return null
    if (detectPlatform() === 'electron') {
      return `${window.location.origin}${window.location.pathname}#${publicPath}`
    }
    return `${window.location.origin}${publicPath}`
  })()

  const copyLink = async () => {
    if (!marketUrl) return
    try {
      await navigator.clipboard.writeText(marketUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      /* ignore */
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title="Online market"
      description="Mijozlar uchun ochiq vitrina linki. Shablon tanlang, mahsulotlar ombordan chiqadi."
      actions={
        <Link
          to="/reservations"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
        >
          Bronlar
        </Link>
      }
    >
      {loading ? (
        <p className="text-sm text-slate-500">Yuklanmoqda...</p>
      ) : (
        <div className="space-y-4">
          {publicPath ? (
            <Box title="Market linki">
              <div className="flex flex-wrap items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-800">
                  {marketUrl ?? publicPath}
                </code>
                <Button type="button" variant="secondary" onClick={() => void copyLink()}>
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? 'Nusxa' : 'Nusxalash'}
                </Button>
                {publicPath ? (
                  <Link
                    to={publicPath}
                    target="_blank"
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                  >
                    <ExternalLink size={16} />
                    Ochish
                  </Link>
                ) : null}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Mijozlar shu link orqali mahsulot tanlab buyurtma beradi → bronlar ro‘yxatiga tushadi.
              </p>
            </Box>
          ) : null}

          <Box title="Sozlamalar">
            <div className="space-y-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_enabled}
                  onChange={(e) => setForm((f) => ({ ...f, is_enabled: e.target.checked }))}
                  className="rounded border-slate-300 text-emerald-600"
                />
                Market yoqilgan
              </label>

              <div>
                <Input
                  label="Slug (link)"
                  value={form.slug}
                  onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase() }))}
                  placeholder="masalan: guliston-market"
                />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={suggesting}
                    onClick={() => void suggestFromStoreName()}
                  >
                    <RefreshCw size={14} className={suggesting ? 'animate-spin' : ''} />
                    {suggesting
                      ? 'Yaratilmoqda...'
                      : `Do‘kon nomidan yaratish${tenant?.name ? ` («${tenant.name}»)` : ''}`}
                  </Button>
                  {slugOk === true ? (
                    <span className="text-xs text-emerald-600">Link bo‘sh</span>
                  ) : slugOk === false ? (
                    <span className="text-xs text-rose-600">Band yoki noto‘g‘ri</span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Natija: /m/{form.slug || '…'} — birinchi ochilishda avtomatik, band bo‘lsa -2, -3…
                </p>
              </div>

              <Input
                label="Do‘kon nomi (vitrina)"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
              <Input
                label="Qisqa shior"
                value={form.tagline}
                onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <PhoneInput
                  label="Telefon"
                  value={form.phone}
                  onChange={(val) => setForm((f) => ({ ...f, phone: val }))}
                />
                <Input
                  label="Manzil"
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                />
              </div>
              <Input
                label="Xush kelibsiz matni"
                value={form.welcome_text}
                onChange={(e) => setForm((f) => ({ ...f, welcome_text: e.target.value }))}
              />

              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.auto_confirm}
                  onChange={(e) => setForm((f) => ({ ...f, auto_confirm: e.target.checked }))}
                  className="rounded border-slate-300 text-emerald-600"
                />
                Buyurtmani avtomatik tasdiqlash (ombordan ushlash)
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.show_stock_qty}
                  onChange={(e) => setForm((f) => ({ ...f, show_stock_qty: e.target.checked }))}
                  className="rounded border-slate-300 text-emerald-600"
                />
                Vitrinada qoldiq miqdorini ko‘rsatish
              </label>
            </div>
          </Box>

          <Box title="Sahifa shabloni">
            <div className="grid gap-3 sm:grid-cols-3">
              {templates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, template: t.id }))}
                  className={`rounded-2xl border p-4 text-left transition ${
                    form.template === t.id
                      ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/30'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="mb-3 flex h-16 items-end gap-1 overflow-hidden rounded-lg bg-slate-100 p-2">
                    {t.id === 'classic' ? (
                      <>
                        <span className="h-8 flex-1 rounded bg-white shadow-sm" />
                        <span className="h-10 flex-1 rounded bg-white shadow-sm" />
                        <span className="h-6 flex-1 rounded bg-white shadow-sm" />
                      </>
                    ) : t.id === 'modern' ? (
                      <span className="h-full w-full rounded bg-slate-800" />
                    ) : (
                      <span className="flex h-full w-full flex-col justify-center gap-1">
                        <span className="h-2 rounded bg-slate-300" />
                        <span className="h-2 rounded bg-slate-300" />
                        <span className="h-2 rounded bg-slate-300" />
                      </span>
                    )}
                  </div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Store size={14} />
                    {t.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{t.description}</p>
                </button>
              ))}
            </div>
          </Box>

          {error ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
          ) : null}
          {saved ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              Saqlandi
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      )}
    </PageShell>
  )
}
