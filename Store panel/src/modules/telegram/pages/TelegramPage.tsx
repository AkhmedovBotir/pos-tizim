import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import {
  BellRing,
  Bot,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  MessageSquareText,
  Radio,
  Receipt,
  RefreshCw,
  Save,
  Send,
  ShoppingBag,
  ShieldCheck,
  Unplug,
  Webhook,
} from 'lucide-react'
import { api, type TelegramWebhookInfo } from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

const MODULE_ID = '24'

type BotLocale = 'uz' | 'uz-Cyrl' | 'ru'

type TelegramPayload = {
  bot_token: string
  bot_username: string
  notify_debt: boolean
  notify_receipt: boolean
  allow_order: boolean
  welcome_text: string
  bot_locale: BotLocale
  is_active: boolean
  verified_bot_id: number | null
  verified_bot_name: string | null
  verified_at: string | null
  webhook_url: string | null
  webhook_set_at: string | null
}

const DEFAULTS: TelegramPayload = {
  bot_token: '',
  bot_username: '',
  notify_debt: true,
  notify_receipt: true,
  allow_order: false,
  welcome_text: 'Assalomu alaykum! Do‘kon botiga xush kelibsiz.',
  bot_locale: 'uz',
  is_active: true,
  verified_bot_id: null,
  verified_bot_name: null,
  verified_at: null,
  webhook_url: null,
  webhook_set_at: null,
}

function normalizeBotLocale(raw: unknown): BotLocale {
  if (raw === 'uz-Cyrl' || raw === 'ru' || raw === 'uz') return raw
  const s = String(raw || '').toLowerCase()
  if (s.includes('cyrl') || s === 'oz') return 'uz-Cyrl'
  if (s.startsWith('ru')) return 'ru'
  return 'uz'
}

function asTelegram(raw: Record<string, unknown> | undefined): TelegramPayload {
  if (!raw) return { ...DEFAULTS }
  return {
    bot_token: typeof raw.bot_token === 'string' ? raw.bot_token : DEFAULTS.bot_token,
    bot_username: typeof raw.bot_username === 'string' ? raw.bot_username : DEFAULTS.bot_username,
    notify_debt: typeof raw.notify_debt === 'boolean' ? raw.notify_debt : DEFAULTS.notify_debt,
    notify_receipt:
      typeof raw.notify_receipt === 'boolean' ? raw.notify_receipt : DEFAULTS.notify_receipt,
    allow_order: typeof raw.allow_order === 'boolean' ? raw.allow_order : DEFAULTS.allow_order,
    welcome_text:
      typeof raw.welcome_text === 'string' && raw.welcome_text.trim()
        ? raw.welcome_text
        : DEFAULTS.welcome_text,
    bot_locale: normalizeBotLocale(raw.bot_locale),
    is_active: typeof raw.is_active === 'boolean' ? raw.is_active : DEFAULTS.is_active,
    verified_bot_id: typeof raw.verified_bot_id === 'number' ? raw.verified_bot_id : null,
    verified_bot_name: typeof raw.verified_bot_name === 'string' ? raw.verified_bot_name : null,
    verified_at: typeof raw.verified_at === 'string' ? raw.verified_at : null,
    webhook_url: typeof raw.webhook_url === 'string' ? raw.webhook_url : null,
    webhook_set_at: typeof raw.webhook_set_at === 'string' ? raw.webhook_set_at : null,
  }
}

function formatWhen(iso: string | null): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('uz-UZ', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

function FeatureToggle({
  checked,
  onChange,
  icon: Icon,
  title,
  hint,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  icon: typeof Receipt
  title: string
  hint: string
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
        checked
          ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/30'
          : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60'
      }`}
    >
      <input
        type="checkbox"
        className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <Icon size={16} className={checked ? 'text-emerald-600' : 'text-slate-400'} />
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</span>
        </span>
        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{hint}</span>
      </span>
    </label>
  )
}

export function TelegramPage() {
  const { t } = useTranslation('pages')
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [form, setForm] = useState<TelegramPayload>(DEFAULTS)
  const [saved, setSaved] = useState<TelegramPayload>(DEFAULTS)
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [hookInfo, setHookInfo] = useState<TelegramWebhookInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [hookBusy, setHookBusy] = useState(false)
  const [debtBusy, setDebtBusy] = useState(false)
  const [testBusy, setTestBusy] = useState(false)
  const [showToken, setShowToken] = useState(false)
  const [testChatId, setTestChatId] = useState('')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const load = useEffectEvent(async () => {
    if (!allowed) return
    setLoading(true)
    setError('')
    try {
      const [res, info] = await Promise.all([
        api.getExtensionSettings(MODULE_ID),
        api.getTelegramWebhookInfo().catch(() => null),
      ])
      const next = asTelegram(res.payload)
      setForm(next)
      setSaved(next)
      setUpdatedAt(res.updated_at)
      setHookInfo(info)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    void load()
  }, [allowed])

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved])
  const username = form.bot_username.replace(/^@/, '').trim()
  const hasToken = Boolean(form.bot_token.trim())
  const verified =
    Boolean(form.verified_at) &&
    Boolean(form.verified_bot_id) &&
    form.bot_token.trim() === saved.bot_token.trim()
  const webhookOn = Boolean(form.webhook_url || hookInfo?.payload_webhook_url)
  const pollingOn = Boolean(hookInfo?.polling_enabled ?? (!webhookOn && hasToken && form.is_active))

  if (!allowed) return <Navigate to="/" replace />

  const applySettings = (res: { payload: Record<string, unknown>; updated_at: string | null }) => {
    const next = asTelegram(res.payload)
    setForm(next)
    setSaved(next)
    setUpdatedAt(res.updated_at)
  }

  const handleSave = async () => {
    setSaving(true)
    setError('')
    setOk('')
    try {
      const payload = { ...form, bot_username: username }
      const res = await api.putExtensionSettings(MODULE_ID, payload)
      applySettings(res)
      setOk('Sozlamalar saqlandi. E-chek Telegram kanali sinxronlandi.')
      const info = await api.getTelegramWebhookInfo().catch(() => null)
      setHookInfo(info)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const handleVerify = async () => {
    setVerifying(true)
    setError('')
    setOk('')
    try {
      const res = await api.verifyTelegramBot(form.bot_token.trim() || undefined)
      if (res.settings) applySettings(res.settings)
      if (res.ok) setOk(res.detail || 'Bot tasdiqlandi')
      else setError(res.detail || 'Tekshiruv muvaffaqiyatsiz')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tekshirish xatosi')
    } finally {
      setVerifying(false)
    }
  }

  const handleSetWebhook = async () => {
    setHookBusy(true)
    setError('')
    setOk('')
    try {
      const res = await api.setTelegramWebhook()
      if (res.settings) applySettings(res.settings)
      if (res.ok) setOk(res.detail)
      else setOk(res.detail || 'Lokalda polling ishlaydi — webhook shart emas')
      setHookInfo(await api.getTelegramWebhookInfo().catch(() => null))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Webhook xatosi')
    } finally {
      setHookBusy(false)
    }
  }

  const handleDeleteWebhook = async () => {
    setHookBusy(true)
    setError('')
    setOk('')
    try {
      const res = await api.deleteTelegramWebhook()
      if (res.settings) applySettings(res.settings)
      setOk(res.detail)
      setHookInfo(await api.getTelegramWebhookInfo().catch(() => null))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Webhook o‘chirish xatosi')
    } finally {
      setHookBusy(false)
    }
  }

  const handleDebtReminders = async () => {
    setDebtBusy(true)
    setError('')
    setOk('')
    try {
      const res = await api.runTelegramDebtReminders()
      if (res.sent > 0) {
        setOk(`Nasiya eslatma yuborildi: ${res.sent} ta`)
      } else if (res.detail) {
        setOk(res.detail)
      } else {
        setOk(
          `Eslatma: yuborildi ${res.sent}, o‘tkazib ${res.skipped}, xato ${res.failed}. ` +
            (res.details?.[0] || ''),
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eslatma xatosi')
    } finally {
      setDebtBusy(false)
    }
  }

  const handleTestMessage = async () => {
    if (!testChatId.trim()) {
      setError('Test uchun chat_id kiriting (mijoz /start qilgach chat_id mijoz kartasida ko‘rinadi)')
      return
    }
    setTestBusy(true)
    setError('')
    setOk('')
    try {
      const res = await api.sendTelegramTestMessage(testChatId.trim())
      setOk(res.detail)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test xabar xatosi')
    } finally {
      setTestBusy(false)
    }
  }

  const copyLink = async () => {
    if (!username) return
    try {
      await navigator.clipboard.writeText(`https://t.me/${username}`)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setError('Nusxa olish ishlamadi')
    }
  }

  return (
    <PageShell
      title={t('telegram.title', { defaultValue: 'Telegram bot va shaxsiy kabinet' })}
      description={t('telegram.description', {
        defaultValue:
          'Registratsiya (telefon tugmasi), chek va nasiya xabarlari, polling/webhook.',
      })}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={loading || verifying || !hasToken}
            onClick={() => void handleVerify()}
            className="!h-9 !text-xs font-semibold"
          >
            {verifying ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
            Tokenni tekshirish
          </Button>
          <Button
            type="button"
            disabled={loading || saving || !dirty}
            onClick={() => void handleSave()}
            className="!h-9 !text-xs font-semibold"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Saqlash
          </Button>
        </div>
      }
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      ) : null}
      {ok ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {ok}
        </div>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <Box
            title="Telegram Bot parametrlari"
            actions={
              <button
                type="button"
                onClick={() => void load()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                Yangilash
              </button>
            }
          >
            {loading ? (
              <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
                <Loader2 size={16} className="animate-spin" />
                Yuklanmoqda…
              </div>
            ) : (
              <div className="space-y-4">
                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <span>
                    <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                      Bot faol
                    </span>
                    <span className="text-xs text-slate-500">O‘chirilsa xabarlar yuborilmaydi</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                </label>

                <div className="relative">
                  <Input
                    label="Bot Token (BotFather dan)"
                    type={showToken ? 'text' : 'password'}
                    value={form.bot_token}
                    onChange={(e) => setForm({ ...form, bot_token: e.target.value })}
                    placeholder="123456789:ABCdefgh..."
                    autoComplete="off"
                    spellCheck={false}
                    className="pr-11 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-2.5 bottom-2.5 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  >
                    {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                <div>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Bot Username
                  </span>
                  <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-900">
                    <span className="border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-400 dark:border-slate-800 dark:bg-slate-800">
                      @
                    </span>
                    <input
                      value={form.bot_username.replace(/^@/, '')}
                      onChange={(e) => setForm({ ...form, bot_username: e.target.value })}
                      placeholder="magazin_pos_bot"
                      className="w-full bg-transparent px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none dark:text-slate-100"
                      spellCheck={false}
                    />
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Salomlashish matni
                  </span>
                  <textarea
                    value={form.welcome_text}
                    onChange={(e) => setForm({ ...form, welcome_text: e.target.value })}
                    rows={3}
                    maxLength={500}
                    className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('telegram.botLocale', { defaultValue: 'Bot tili' })}
                  </span>
                  <div className="flex gap-2">
                    {(
                      [
                        { value: 'uz' as const, label: 'UZ' },
                        { value: 'uz-Cyrl' as const, label: 'ЎЗ' },
                        { value: 'ru' as const, label: 'RU' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setForm({ ...form, bot_locale: opt.value })}
                        className={
                          form.bot_locale === opt.value
                            ? 'rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white'
                            : 'rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                        }
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {t('telegram.botLocaleHint', {
                      defaultValue:
                        'Tugmalar va bot xabarlari shu tilda chiqadi (panel tilidan mustaqil)',
                    })}
                  </p>
                </div>

                <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                    <BellRing size={16} className="text-emerald-600" />
                    Bot imkoniyatlari
                  </p>
                  <FeatureToggle
                    checked={form.notify_receipt}
                    onChange={(v) => setForm({ ...form, notify_receipt: v })}
                    icon={Receipt}
                    title="Elektron chekni Telegramga yuborish"
                    hint="Savdo cheki mijozning bog‘langan chatiga haqiqiy yuboriladi"
                  />
                  <FeatureToggle
                    checked={form.notify_debt}
                    onChange={(v) => setForm({ ...form, notify_debt: v })}
                    icon={MessageSquareText}
                    title="Nasiya eslatmalari"
                    hint="/qarz buyrug‘i + avtomatik eslatma (soatiga) va qo‘lda yuborish"
                  />
                  <FeatureToggle
                    checked={form.allow_order}
                    onChange={(v) => setForm({ ...form, allow_order: v })}
                    icon={ShoppingBag}
                    title="Bot orqali buyurtma"
                    hint="/buyurtma — market vitrina havolasini ochadi. Avval Bron → Market yoqing."
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    disabled={saving || !dirty}
                    onClick={() => void handleSave()}
                    className="!h-10 font-semibold"
                  >
                    {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                    Sozlamalarni saqlash
                  </Button>
                  {dirty ? (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={saving}
                      onClick={() => {
                        setForm(saved)
                        setError('')
                        setOk('')
                      }}
                      className="!h-10"
                    >
                      Bekor qilish
                    </Button>
                  ) : null}
                </div>
              </div>
            )}
          </Box>

          <Box title="Ulanish va xabarlar">
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={hookBusy || !hasToken || !form.is_active}
                  onClick={() => void handleSetWebhook()}
                  className="!h-10 !text-xs font-semibold"
                >
                  {hookBusy ? <Loader2 size={14} className="animate-spin" /> : <Webhook size={14} />}
                  Webhook ulash
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={hookBusy || !webhookOn}
                  onClick={() => void handleDeleteWebhook()}
                  className="!h-10 !text-xs font-semibold"
                >
                  <Unplug size={14} />
                  Webhookni o‘chirish
                </Button>
              </div>
              <p className="text-[11px] text-slate-500">
                Webhook uchun serverda <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">PUBLIC_API_BASE=https://...</code>{' '}
                kerak. Lokalda polling avtomatik ishlaydi.
              </p>

              <div className="flex flex-wrap gap-2">
                <Input
                  label="Test chat_id"
                  value={testChatId}
                  onChange={(e) => setTestChatId(e.target.value)}
                  placeholder="123456789"
                  className="font-mono text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={testBusy || !hasToken}
                  onClick={() => void handleTestMessage()}
                  className="!h-9 !text-xs font-semibold"
                >
                  {testBusy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  Test xabar
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={debtBusy || !form.notify_debt}
                  onClick={() => void handleDebtReminders()}
                  className="!h-9 !text-xs font-semibold"
                >
                  {debtBusy ? <Loader2 size={14} className="animate-spin" /> : <BellRing size={14} />}
                  Nasiya eslatmalarini yuborish
                </Button>
              </div>
            </div>
          </Box>

          <Box title="Mijoz uchun qadamlar">
            <ol className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <li className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
                  1
                </span>
                <span>
                  <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="font-semibold text-emerald-700 hover:underline">
                    @BotFather
                  </a>{' '}
                  dan bot yarating, tokenni saqlang va tekshiring.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
                  2
                </span>
                <span>
                  Mijoz <code className="rounded bg-slate-100 px-1 text-xs dark:bg-slate-800">/start</code> bosadi →
                  «Telefon raqamni yuborish» tugmasi (Telegram contact) → ro‘yxatdan o‘tadi (ism+telefon).
                </span>
              </li>
              <li className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
                  3
                </span>
                <span>
                  Kassada shu mijozni tanlab savdo/nasiya qiling — chek Telegramga ketadi. Nasiya to‘lovida ham
                  xabar boradi. <code className="rounded bg-slate-100 px-1 text-xs dark:bg-slate-800">/qarz</code> —
                  qoldiq.
                </span>
              </li>
            </ol>
          </Box>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <Box title="Holat">
            <div className="space-y-3">
              <div
                className={`flex items-center gap-3 rounded-xl border p-3.5 ${
                  verified
                    ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/40'
                    : hasToken
                      ? 'border-amber-200 bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/30'
                      : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <div
                  className={`grid h-11 w-11 place-items-center rounded-xl text-white ${
                    verified ? 'bg-emerald-500' : hasToken ? 'bg-amber-500' : 'bg-slate-400'
                  }`}
                >
                  <Bot size={22} />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900 dark:text-slate-100">
                    {username ? `@${username}` : 'Bot tanlanmagan'}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {verified
                      ? `Tasdiqlangan${form.verified_bot_name ? ` · ${form.verified_bot_name}` : ''}`
                      : hasToken
                        ? 'Token bor · tekshirish tavsiya etiladi'
                        : 'Token kiritilmagan'}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                  <dt className="text-slate-400">Kanal</dt>
                  <dd className="mt-0.5 flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-100">
                    {webhookOn ? <Webhook size={12} /> : <Radio size={12} />}
                    {webhookOn ? 'Webhook' : pollingOn ? 'Polling' : 'O‘chiq'}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                  <dt className="text-slate-400">O‘zgarish</dt>
                  <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
                    {dirty ? 'Saqlanmagan' : 'Sinxron'}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                  <dt className="text-slate-400">Bot ID</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-slate-800 dark:text-slate-100">
                    {form.verified_bot_id ?? '—'}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                  <dt className="text-slate-400">Oxirgi saqlash</dt>
                  <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
                    {formatWhen(updatedAt)}
                  </dd>
                </div>
              </dl>

              {webhookOn ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                  <p className="font-semibold">Webhook ulangan</p>
                  <p className="mt-0.5 break-all font-mono opacity-90">
                    {form.webhook_url || hookInfo?.payload_webhook_url}
                  </p>
                  <p className="mt-1 opacity-80">{formatWhen(form.webhook_set_at || hookInfo?.webhook_set_at || null)}</p>
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50/80 px-3 py-2 text-xs text-sky-900 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-200">
                  <Radio size={14} className="mt-0.5 shrink-0" />
                  <span>
                    Lokal/polling rejimi: bot xabarlari sales-service fonida o‘qiladi (getUpdates).
                  </span>
                </div>
              )}

              {username ? (
                <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <Link2 size={14} />
                    Havola
                  </p>
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800">
                    <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      https://t.me/{username}
                    </span>
                    <button type="button" onClick={() => void copyLink()} className="rounded-md p-1.5 text-slate-500 hover:bg-white dark:hover:bg-slate-700">
                      <Copy size={14} />
                    </button>
                    <a
                      href={`https://t.me/${username}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-md p-1.5 text-emerald-600 hover:bg-white dark:hover:bg-slate-700"
                    >
                      <ExternalLink size={14} />
                    </a>
                  </div>
                  {copied ? <p className="text-[11px] text-emerald-600">Havola nusxalandi</p> : null}
                </div>
              ) : null}
            </div>
          </Box>

          <Box title="Nima ishlaydi">
            <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex gap-2">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                Sozlamalar DB da + token getMe tekshiruvi
              </li>
              <li className="flex gap-2">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                Webhook (https) yoki lokal polling
              </li>
              <li className="flex gap-2">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                /start + telefon → mijoz bog‘lash
              </li>
              <li className="flex gap-2">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                E-chek Telegramga haqiqiy sendMessage
              </li>
              <li className="flex gap-2">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                Nasiya /qarz + avtomatik/qo‘lda eslatma
              </li>
              <li className="flex gap-2">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                /buyurtma → market vitrina havola (modul 26)
              </li>
            </ul>
          </Box>
        </div>
      </div>
    </PageShell>
  )
}
