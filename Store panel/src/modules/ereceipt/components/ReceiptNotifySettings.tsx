import { useEffect, useEffectEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Save } from 'lucide-react'
import { api, type EreceiptSettings } from '@/shared/lib/api'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

/** Sozlamalar: faqat xabarnoma. Dizayn — /receipts. */
export function ReceiptNotifySettings() {
  const [settings, setSettings] = useState<EreceiptSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const load = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const s = await api.getEreceiptSettings()
      setSettings(s)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    void load()
  }, [])

  const save = async () => {
    if (!settings) return
    setSaving(true)
    setError('')
    setOk('')
    try {
      const s = await api.updateEreceiptSettings({
        auto_print: settings.auto_print,
        auto_sms: settings.auto_sms,
        auto_telegram: settings.auto_telegram,
        sms_enabled: settings.sms_enabled,
        telegram_enabled: settings.telegram_enabled,
        sms_provider_note: settings.sms_provider_note,
        telegram_chat_hint: settings.telegram_chat_hint,
      })
      setSettings(s)
      setOk('Chek xabarnoma sozlamalari saqlandi')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <Box className="text-sm text-slate-500">Chek sozlamalari yuklanmoqda...</Box>
  }

  return (
    <div className="space-y-4">
      {error ? (
        <Box className="border-rose-200 bg-rose-50 text-sm text-rose-700">{error}</Box>
      ) : null}
      {ok ? (
        <Box className="border-emerald-200 bg-emerald-50 text-sm text-emerald-700">{ok}</Box>
      ) : null}

      <Box title="Chek xabarnomalari">
        <p className="mb-3 text-sm text-slate-600">
          SMS / Telegram va avtomatik yuborish. Logo va matnlar —{' '}
          <Link to="/receipts" className="font-medium text-emerald-700 underline">
            Elektron chek
          </Link>{' '}
          modulida.
        </p>
        {settings ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ['sms_enabled', 'SMS kanali yoqilgan'],
                  ['telegram_enabled', 'Telegram kanali yoqilgan'],
                  ['auto_print', 'Savdodan keyin chekni ochish'],
                  ['auto_sms', 'Avtomatik SMS'],
                  ['auto_telegram', 'Avtomatik Telegram'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(settings[key])}
                    onChange={(e) =>
                      setSettings({ ...settings, [key]: e.target.checked })
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Input
                label="SMS provider eslatmasi"
                value={settings.sms_provider_note ?? ''}
                onChange={(e) =>
                  setSettings({ ...settings, sms_provider_note: e.target.value })
                }
                placeholder="Eskiz / Playmobile"
              />
              <Input
                label="Telegram chat / hint"
                value={settings.telegram_chat_hint ?? ''}
                onChange={(e) =>
                  setSettings({ ...settings, telegram_chat_hint: e.target.value })
                }
                placeholder="@dokon yoki chat_id"
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" disabled={saving} onClick={() => void save()}>
                <Save size={14} />
                {saving ? 'Saqlanmoqda...' : 'Xabarnomani saqlash'}
              </Button>
              <Link to="/receipts">
                <Button type="button" variant="secondary">
                  <FileText size={14} />
                  Logo va matnlar
                </Button>
              </Link>
            </div>
          </>
        ) : null}
      </Box>
    </div>
  )
}
