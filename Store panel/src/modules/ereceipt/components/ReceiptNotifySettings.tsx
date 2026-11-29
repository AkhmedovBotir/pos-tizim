import { useEffect, useEffectEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Save } from 'lucide-react'
import { api, type EreceiptSettings } from '@/shared/lib/api'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

/** Sozlamalar: SMS / Telegram xabarnoma. Dizayn — /receipts. */
export function ReceiptNotifySettings() {
  const [settings, setSettings] = useState<EreceiptSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [smsStatus, setSmsStatus] = useState<{
    ready: boolean
    detail?: string | null
    balance?: unknown
  } | null>(null)

  const load = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const [s, st] = await Promise.all([
        api.getEreceiptSettings(),
        api.getSmsGatewayStatus().catch(() => null),
      ])
      setSettings(s)
      setSmsStatus(st)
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
        auto_sms: settings.sms_on_sale,
        auto_telegram: settings.auto_telegram,
        sms_enabled: settings.sms_enabled,
        telegram_enabled: settings.telegram_enabled,
        sms_provider_note: settings.sms_provider_note,
        telegram_chat_hint: settings.telegram_chat_hint,
        sms_on_sale: settings.sms_on_sale,
        sms_on_credit: settings.sms_on_credit,
        sms_on_debt_due: settings.sms_on_debt_due,
        sms_on_debt_paid: settings.sms_on_debt_paid,
        sms_debt_due_days: settings.sms_debt_due_days,
        sms_tpl_credit: settings.sms_tpl_credit,
        sms_tpl_debt_due: settings.sms_tpl_debt_due,
        sms_tpl_receipt: settings.sms_tpl_receipt,
        sms_tpl_debt_paid: settings.sms_tpl_debt_paid,
        sms_receipt_base_url: settings.sms_receipt_base_url,
      })
      setSettings(s)
      setOk('Xabarnoma sozlamalari saqlandi')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <Box className="text-sm text-slate-500">Chek sozlamalari yuklanmoqda...</Box>
  }

  const gatewayReady = Boolean(settings?.sms_gateway_ready || smsStatus?.ready)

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
          Telefon raqamli mijozlarga SMS (Eskiz) va Telegram xabarlari. Logo/matn —{' '}
          <Link to="/receipts" className="font-medium text-emerald-700 underline">
            Elektron chek
          </Link>
          .
        </p>

        <div
          className={`mb-3 rounded-lg border px-3 py-2 text-[11px] ${
            gatewayReady
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-100 bg-amber-50 text-amber-900'
          }`}
        >
          {gatewayReady
            ? 'Eskiz SMS gateway tayyor (.env kalitlari topildi).'
            : 'Eskiz hali tayyor emas — backend .env da SMS_GATEWAY_EMAIL / PASSWORD tekshiring.'}
          {smsStatus?.detail ? ` ${smsStatus.detail}` : ''}
        </div>

        {settings ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ['sms_enabled', 'SMS kanali yoqilgan (umumiy)'],
                  ['sms_on_sale', 'Savdo / elektron chek SMS'],
                  ['sms_on_credit', 'Nasiya rasmiylashtirish SMS'],
                  ['sms_on_debt_due', 'Nasiya muddat eslatma SMS'],
                  ['sms_on_debt_paid', 'Qarz to‘lovi / yopilish SMS'],
                  ['telegram_enabled', 'Telegram kanali yoqilgan'],
                  ['auto_telegram', 'Avtomatik Telegram'],
                  ['auto_print', 'Savdodan keyin chekni ochish'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(settings[key])}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  {label}
                </label>
              ))}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Input
                label="Qarz eslatma muddati (kun)"
                type="number"
                min={0}
                max={365}
                value={String(settings.sms_debt_due_days ?? 7)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    sms_debt_due_days: Number(e.target.value || 7),
                  })
                }
              />
              <Input
                label="Elektron chek havola asosi (SMS dagi link)"
                value={settings.sms_receipt_base_url ?? ''}
                onChange={(e) =>
                  setSettings({ ...settings, sms_receipt_base_url: e.target.value })
                }
                placeholder="https://api.chek24.uz"
              />
              <p className="text-[11px] text-slate-500 -mt-1">
                Tavsiya: <code className="rounded bg-slate-100 px-1">https://api.chek24.uz</code> —
                SMS da ochiladigan sahifa:{' '}
                <code className="rounded bg-slate-100 px-1">/sales/ereceipt/p/ID/TOKEN</code>.
                Bo‘sh bo‘lsa ham shu API ishlatiladi.
              </p>
              <Input
                label="SMS provider eslatmasi"
                value={settings.sms_provider_note ?? ''}
                onChange={(e) =>
                  setSettings({ ...settings, sms_provider_note: e.target.value })
                }
                placeholder="Eskiz"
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

            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              <p className="text-sm font-semibold text-slate-800">SMS shablonlar</p>
              <p className="text-[11px] text-slate-500">
                Matn my.eskiz.uz dagi tasdiqlangan shablon bilan bir xil bo‘lishi shart. Placeholderlar:{' '}
                {"{mijoz_ismi}"}, {"{dokon_nomi}"}, {"{summa}"}, {"{qarz_balansi}"}, {"{qarz_summasi}"},{" "}
                {"{muddat}"}, {"{havola}"}. {"{havola}"} — to‘liq https link (yuqoridagi asos + /r/…).
              </p>
              {(
                [
                  ['sms_tpl_credit', '1. Nasiya rasmiylashtirish (+ chek havola)'],
                  ['sms_tpl_debt_due', '2. Nasiya to‘lov muddati / eslatma'],
                  ['sms_tpl_receipt', '3. Savdo rahmat / elektron chek'],
                  ['sms_tpl_debt_paid', '4. Qarz to‘lovi / yopilish'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600">{label}</span>
                  <textarea
                    rows={3}
                    value={settings[key] ?? ''}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </label>
              ))}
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
