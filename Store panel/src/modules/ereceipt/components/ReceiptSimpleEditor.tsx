import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Printer, Save, Trash2, Upload } from 'lucide-react'
import {
  api,
  ereceiptImageSrc,
  type EreceiptSettings,
  type ReceiptPreview,
} from '@/shared/lib/api'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { ReceiptTicket } from './ReceiptTicket'
import { printReceipt } from '../lib/receiptPrinter'

const PLACEHOLDERS = [
  { key: '{{store_name}}', label: 'Do‘kon nomi' },
  { key: '{{store_phone}}', label: 'Telefon' },
  { key: '{{store_address}}', label: 'Manzil' },
  { key: '{{store_city}}', label: 'Shahar' },
  { key: '{{branch_name}}', label: 'Filial' },
]

export function ReceiptSimpleEditor() {
  const { t } = useTranslation('common')

  const [settings, setSettings] = useState<EreceiptSettings | null>(null)
  const [preview, setPreview] = useState<ReceiptPreview | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const refreshPreview = useEffectEvent(async (s: EreceiptSettings) => {
    try {
      const p = await api.previewReceipt({
        paper_width_mm: s.paper_width_mm,
        logo_width_percent: s.logo_width_percent,
        logo_url: s.show_logo ? s.logo_url : null,
        show_logo: s.show_logo,
        show_meta: s.show_meta,
        show_items: s.show_items,
        show_totals: s.show_totals,
        header_lines: s.header_lines,
        footer_lines: s.footer_lines,
      })
      setPreview(p)
    } catch {
      /* preview ixtiyoriy */
    }
  })

  const load = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const s = await api.getEreceiptSettings()
      setSettings(s)
      await refreshPreview(s)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    void load()
  }, [])

  const patch = (partial: Partial<EreceiptSettings>) => {
    if (!settings) return
    const next = { ...settings, ...partial }
    setSettings(next)
    void refreshPreview(next)
  }

  const setHeaderLine = (index: number, value: string) => {
    if (!settings) return
    const lines = [...settings.header_lines]
    lines[index] = value
    patch({ header_lines: lines })
  }

  const setFooterLine = (index: number, value: string) => {
    if (!settings) return
    const lines = [...settings.footer_lines]
    lines[index] = value
    patch({ footer_lines: lines })
  }

  const save = async () => {
    if (!settings) return
    setSaving(true)
    setError('')
    setOk('')
    try {
      const s = await api.updateEreceiptSettings({
        paper_width_mm: settings.paper_width_mm,
        logo_width_percent: settings.logo_width_percent,
        show_logo: settings.show_logo,
        show_meta: settings.show_meta,
        show_items: settings.show_items,
        show_totals: settings.show_totals,
        header_lines: settings.header_lines,
        footer_lines: settings.footer_lines,
        auto_print: settings.auto_print,
        auto_sms: settings.auto_sms,
        auto_telegram: settings.auto_telegram,
        sms_enabled: settings.sms_enabled,
        telegram_enabled: settings.telegram_enabled,
        sms_provider_note: settings.sms_provider_note,
        telegram_chat_hint: settings.telegram_chat_hint,
      })
      setSettings(s)
      await refreshPreview(s)
      setOk('Chek sozlamalari saqlandi')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const onLogo = async (file: File | null) => {
    if (!file) return
    setError('')
    try {
      const s = await api.uploadEreceiptLogo(file)
      setSettings(s)
      await refreshPreview(s)
      setOk('Logo yuklandi')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logo xatosi')
    }
  }

  const clearLogo = async () => {
    setError('')
    try {
      const s = await api.clearEreceiptLogo()
      setSettings(s)
      await refreshPreview(s)
      setOk('Logo o‘chirildi')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logo o‘chirish xatosi')
    }
  }

  if (loading) {
    return <Box className="text-sm text-slate-500">{t('common:loading')}</Box>
  }
  if (!settings) {
    return <Box className="text-sm text-rose-600">{error || 'Sozlama topilmadi'}</Box>
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
      <div className="space-y-4">
        {error ? (
          <Box className="border-rose-200 bg-rose-50 text-sm text-rose-700">{error}</Box>
        ) : null}
        {ok ? (
          <Box className="border-emerald-200 bg-emerald-50 text-sm text-emerald-700">{ok}</Box>
        ) : null}

        <Box title="Logo">
          <label className="mb-3 flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settings.show_logo}
              onChange={(e) => patch({ show_logo: e.target.checked })}
            />
            Logoni chekda ko‘rsatish
          </label>
          <div className="flex flex-wrap items-center gap-3">
            {settings.logo_url ? (
              <img
                src={ereceiptImageSrc(settings.logo_url)}
                alt="Logo"
                className="h-16 w-16 rounded-lg border border-slate-200 object-contain bg-white"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[10px] text-slate-400">
                Logo yo‘q
              </div>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
              <Upload size={14} />
              Yuklash
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void onLogo(e.target.files?.[0] ?? null)}
              />
            </label>
            {settings.logo_url ? (
              <Button type="button" variant="secondary" onClick={() => void clearLogo()}>
                <Trash2 size={14} />
                O‘chirish
              </Button>
            ) : null}
          </div>
          <label className="mt-3 block text-[11px] text-slate-600">
            Kenglik {settings.logo_width_percent}%
            <input
              type="range"
              min={15}
              max={100}
              value={settings.logo_width_percent}
              onChange={(e) => patch({ logo_width_percent: Number(e.target.value) })}
              className="mt-1 w-full max-w-xs"
            />
          </label>
        </Box>

        <Box title="Yuqori matnlar">
          <p className="mb-2 text-xs text-slate-500">
            Qatorni o‘zgartiring yoki bo‘sh qoldirib o‘chiring. Placeholder:{' '}
            {PLACEHOLDERS.map((p) => p.key).join(', ')}
          </p>
          <div className="space-y-2">
            {settings.header_lines.map((line, i) => (
              <div key={i} className="flex gap-2">
                <input
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={line}
                  onChange={(e) => setHeaderLine(i, e.target.value)}
                  placeholder="Matn yoki {{store_name}}"
                />
                <button
                  type="button"
                  className="rounded-xl border border-slate-200 px-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  onClick={() =>
                    patch({
                      header_lines: settings.header_lines.filter((_, j) => j !== i),
                    })
                  }
                  title="O‘chirish"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="secondary"
            className="mt-2"
            onClick={() => patch({ header_lines: [...settings.header_lines, ''] })}
          >
            <Plus size={14} />
            Qator qo‘shish
          </Button>
        </Box>

        <Box title="Chek tarkibi">
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ['show_meta', 'Sana / kassir / chek №'],
                ['show_items', 'Mahsulotlar'],
                ['show_totals', 'Jami / to‘lov'],
                ['auto_print', 'Savdodan keyin chekni ochish'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(settings[key])}
                  onChange={(e) => patch({ [key]: e.target.checked })}
                />
                {label}
              </label>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="text-sm text-slate-600 self-center">Qog‘oz:</span>
            {([58, 80] as const).map((mm) => (
              <button
                key={mm}
                type="button"
                className={`rounded-xl border px-3 py-1.5 text-sm ${
                  settings.paper_width_mm === mm
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 text-slate-600'
                }`}
                onClick={() => patch({ paper_width_mm: mm })}
              >
                {mm} mm
              </button>
            ))}
          </div>
        </Box>

        <Box title="Pastki matnlar">
          <div className="space-y-2">
            {settings.footer_lines.map((line, i) => (
              <div key={i} className="flex gap-2">
                <input
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={line}
                  onChange={(e) => setFooterLine(i, e.target.value)}
                  placeholder="Masalan: Rahmat!"
                />
                <button
                  type="button"
                  className="rounded-xl border border-slate-200 px-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  onClick={() =>
                    patch({
                      footer_lines: settings.footer_lines.filter((_, j) => j !== i),
                    })
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="secondary"
            className="mt-2"
            onClick={() => patch({ footer_lines: [...settings.footer_lines, ''] })}
          >
            <Plus size={14} />
            Qator qo‘shish
          </Button>
        </Box>

        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={saving} onClick={() => void save()}>
            <Save size={14} />
            {saving ? 'Saqlanmoqda…' : 'Saqlash'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!preview}
            onClick={() => preview && void printReceipt(preview)}
          >
            <Printer size={14} />
            Sinab chop etish
          </Button>
        </div>
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        <Box title="Ko‘rinish">
          <ReceiptTicket preview={preview} maxHeightClass="max-h-[70vh]" />
        </Box>
      </div>
    </div>
  )
}
