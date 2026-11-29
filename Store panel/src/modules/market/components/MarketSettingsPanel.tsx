import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Copy, ExternalLink, Link2, RefreshCw } from 'lucide-react'
import {
  api,
  type MarketSettings,
  type MarketTemplateId,
  type MarketTemplateInfo,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Box } from '@/shared/ui/Box'

const TEMPLATE_PREVIEW: Record<
  MarketTemplateId,
  { bg: string; accent: string; label: string }
> = {
  classic: { bg: 'bg-stone-50', accent: 'border-stone-300', label: 'Kartalar' },
  modern: { bg: 'bg-zinc-900', accent: 'border-zinc-600', label: 'Qorong‘u' },
  compact: { bg: 'bg-slate-50', accent: 'border-slate-300', label: 'Ro‘yxat' },
  gallery: { bg: 'bg-amber-50', accent: 'border-amber-300', label: 'Galereya' },
  minimal: { bg: 'bg-white', accent: 'border-emerald-300', label: 'Minimal' },
}

export function MarketSettingsPanel() {
  const { t } = useTranslation('pages')
  const { activeBranch, session } = useAuth()
  const [settings, setSettings] = useState<MarketSettings | null>(null)
  const [templates, setTemplates] = useState<MarketTemplateInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [okMsg, setOkMsg] = useState('')
  const [slugStatus, setSlugStatus] = useState<string>('')
  const [copied, setCopied] = useState(false)

  const [form, setForm] = useState({
    is_enabled: false,
    slug: '',
    template: 'classic' as MarketTemplateId,
    title: '',
    tagline: '',
    phone: '',
    address: '',
    welcome_text: '',
    auto_confirm: false,
    show_stock_qty: false,
  })

  const publicUrl = (() => {
    const slug = form.slug.trim()
    if (slug.length < 3) return ''
    // Electron: hash router → /#/m/slug ; web: /m/slug
    if (window.location.hash.startsWith('#/')) {
      return `${window.location.origin}${window.location.pathname}#/m/${slug}`
    }
    return `${window.location.origin}/m/${slug}`
  })()

  const load = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const [s, tpl] = await Promise.all([
        api.getMarketSettings(),
        api.getMarketTemplates(),
      ])
      setSettings(s)
      setTemplates(tpl)
      setForm({
        is_enabled: s.is_enabled,
        slug: s.slug || '',
        template: (s.template as MarketTemplateId) || 'classic',
        title: s.title || '',
        tagline: s.tagline || '',
        phone: s.phone || '',
        address: s.address || '',
        welcome_text: s.welcome_text || '',
        auto_confirm: s.auto_confirm,
        show_stock_qty: s.show_stock_qty,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common:error'))
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    void load()
    // load = useEffectEvent — dependency ga qo‘shilmasin (aks holda cheksiz yangilanadi)
  }, [activeBranch?.id])

  async function onSuggestSlug() {
    setSaving(true)
    setError('')
    try {
      const s = await api.suggestMarketSlug()
      setSettings(s)
      setForm((f) => ({
        ...f,
        slug: s.slug || '',
        title: s.title || f.title,
      }))
      setOkMsg(t('reservations.market.slugReady', { defaultValue: 'Slug tayyor' }))
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common:error'))
    } finally {
      setSaving(false)
    }
  }

  async function onCheckSlug() {
    if (!form.slug.trim()) return
    try {
      const r = await api.checkMarketSlug(form.slug.trim())
      setSlugStatus(
        r.available
          ? t('reservations.market.slugFree', { defaultValue: 'Bo‘sh' })
          : r.reason || t('reservations.market.slugTaken', { defaultValue: 'Band' }),
      )
    } catch (e) {
      setSlugStatus(e instanceof Error ? e.message : '—')
    }
  }

  async function onSave() {
    setSaving(true)
    setError('')
    setOkMsg('')
    try {
      const branchId = activeBranch?.id ?? settings?.branch_id ?? 0
      const s = await api.updateMarketSettings({
        is_enabled: form.is_enabled,
        branch_id: branchId,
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
      setSettings(s)
      setOkMsg(t('reservations.market.saved', { defaultValue: 'Saqlandi' }))
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common:error'))
    } finally {
      setSaving(false)
    }
  }

  async function copyLink() {
    if (!publicUrl) return
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setError(t('reservations.market.copyFail', { defaultValue: 'Nusxa olinmadi' }))
    }
  }

  if (loading) {
    return <p className="text-sm text-slate-500">{t('common:loading')}</p>
  }

  return (
    <div className="space-y-4">
      <Box
        title={t('reservations.market.settingsTitle', {
          defaultValue: 'Ochiq market (vitrina)',
        })}
      >
        <p className="mb-4 text-sm text-slate-600">
          {t('reservations.market.settingsHint', {
            defaultValue:
              'Filial omboridagi mavjud mahsulotlarni havola orqali ko‘rsatish va bron buyurtma olish.',
          })}
        </p>
        <p className="mb-4 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
          {t('reservations.market.branch', { defaultValue: 'Filial' })}:{' '}
          <strong>
            {activeBranch?.name ||
              session?.active_branch?.name ||
              `#${activeBranch?.id ?? settings?.branch_id ?? '—'}`}
          </strong>
        </p>

        {error ? (
          <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        ) : null}
        {okMsg ? (
          <p className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {okMsg}
          </p>
        ) : null}

        <label className="mb-4 flex items-center gap-2 text-sm text-slate-800">
          <input
            type="checkbox"
            checked={form.is_enabled}
            onChange={(e) =>
              setForm((f) => ({ ...f, is_enabled: e.target.checked }))
            }
            className="size-4 rounded border-slate-300"
          />
          {t('reservations.market.enabled', { defaultValue: 'Market yoqilgan' })}
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">Slug</span>
            <div className="flex gap-2">
              <Input
                value={form.slug}
                onChange={(e) => {
                  setForm((f) => ({ ...f, slug: e.target.value }))
                  setSlugStatus('')
                }}
                placeholder="mening-dokonim"
              />
              <Button type="button" variant="secondary" onClick={() => void onCheckSlug()}>
                {t('reservations.market.check', { defaultValue: 'Tekshir' })}
              </Button>
            </div>
            {slugStatus ? (
              <span className="mt-1 block text-xs text-slate-500">{slugStatus}</span>
            ) : null}
          </label>
          <div className="flex items-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => void onSuggestSlug()}
              disabled={saving}
            >
              <RefreshCw size={16} />
              {t('reservations.market.suggest', { defaultValue: 'Slug yaratish' })}
            </Button>
          </div>
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block text-slate-600">
              {t('reservations.market.titleField', { defaultValue: 'Sarlavha' })}
            </span>
            <Input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block text-slate-600">
              {t('reservations.market.tagline', { defaultValue: 'Qisqa matn' })}
            </span>
            <Input
              value={form.tagline}
              onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">
              {t('reservations.market.phone', { defaultValue: 'Telefon' })}
            </span>
            <Input
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">
              {t('reservations.market.address', { defaultValue: 'Manzil' })}
            </span>
            <Input
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block text-slate-600">
              {t('reservations.market.welcome', { defaultValue: 'Xush kelibsiz matni' })}
            </span>
            <textarea
              value={form.welcome_text}
              onChange={(e) =>
                setForm((f) => ({ ...f, welcome_text: e.target.value }))
              }
              rows={3}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.auto_confirm}
              onChange={(e) =>
                setForm((f) => ({ ...f, auto_confirm: e.target.checked }))
              }
              className="size-4 rounded border-slate-300"
            />
            {t('reservations.market.autoConfirm', {
              defaultValue: 'Avto-tasdiq (darhol bron)',
            })}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.show_stock_qty}
              onChange={(e) =>
                setForm((f) => ({ ...f, show_stock_qty: e.target.checked }))
              }
              className="size-4 rounded border-slate-300"
            />
            {t('reservations.market.showQty', {
              defaultValue: 'Qoldiq miqdorini ko‘rsatish',
            })}
          </label>
        </div>
      </Box>

      <Box
        title={t('reservations.market.templates', {
          defaultValue: 'Interfeys shabloni (5 ta)',
        })}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {(templates.length
            ? templates
            : (Object.keys(TEMPLATE_PREVIEW) as MarketTemplateId[]).map((id) => ({
                id,
                name: TEMPLATE_PREVIEW[id].label,
                description: '',
              }))
          ).map((tpl) => {
            const id = tpl.id as MarketTemplateId
            const prev = TEMPLATE_PREVIEW[id] || TEMPLATE_PREVIEW.classic
            const selected = form.template === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setForm((f) => ({ ...f, template: id }))}
                className={`rounded-2xl border-2 p-3 text-left transition ${
                  selected
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div
                  className={`mb-2 h-16 rounded-xl border ${prev.accent} ${prev.bg}`}
                />
                <p className="text-sm font-medium text-slate-900">{tpl.name}</p>
                {tpl.description ? (
                  <p className="mt-1 text-xs text-slate-500">{tpl.description}</p>
                ) : null}
                {selected ? (
                  <span className="mt-2 inline-flex items-center gap-1 text-xs text-emerald-700">
                    <Check size={12} />{' '}
                    {t('reservations.market.selected', { defaultValue: 'Tanlangan' })}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      </Box>

      <Box title={t('reservations.market.link', { defaultValue: 'Ochiq havola' })}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
            <Link2 size={16} className="shrink-0 text-slate-400" />
            <span className="truncate">{publicUrl || '—'}</span>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void copyLink()}
            disabled={!publicUrl}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied
              ? t('reservations.market.copied', { defaultValue: 'Nusxa' })
              : t('reservations.market.copy', { defaultValue: 'Nusxa olish' })}
          </Button>
          {publicUrl && form.is_enabled ? (
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink size={16} />
              {t('reservations.market.open', { defaultValue: 'Ochish' })}
            </a>
          ) : null}
        </div>
      </Box>

      <div className="flex justify-end">
        <Button onClick={() => void onSave()} disabled={saving}>
          {saving ? t('common:saving') : t('common:save')}
        </Button>
      </div>
    </div>
  )
}
