import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import {
  CheckCircle2,
  CircleDashed,
  Monitor,
  Printer,
  RefreshCw,
  Scale,
  ScanBarcode,
  Usb,
  Wallet,
} from 'lucide-react'
import {
  api,
  type DeviceSettings,
  type ReceiptPreview,
  type ReceiptTicketData,
} from '@/shared/lib/api'
import {
  detectPlatform,
  type ElectronPrinterInfo,
  type ElectronUsbDevice,
} from '@/shared/lib/platform'
import { useAuth } from '@/shared/auth/AuthContext'
import {
  DEFAULT_WINDOWS_PRINTER,
  listAgentPrinters,
  normalizeWindowsPrinterName,
  pingLocalPrintAgent,
  printReceipt,
  startPrintService,
} from '@/modules/ereceipt/lib/receiptPrinter'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'

const MODULE_ID = '22'

type Status = 'idle' | 'checking' | 'ok' | 'fail'

function StatusPill({ status }: { status: Status }) {
  const map = {
    idle: { t: 'Kutilmoqda', c: 'bg-slate-100 text-slate-600' },
    checking: { t: 'Tekshirilmoqda…', c: 'bg-amber-100 text-amber-800' },
    ok: { t: 'Ulangan', c: 'bg-emerald-100 text-emerald-800' },
    fail: { t: 'Topilmadi', c: 'bg-rose-100 text-rose-700' },
  }[status]
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${map.c}`}>
      {map.t}
    </span>
  )
}

function pickBestPrinter(
  list: ElectronPrinterInfo[],
  preferred?: string,
): ElectronPrinterInfo | undefined {
  const pref = normalizeWindowsPrinterName(preferred)
  return (
    list.find((p) => p.name === pref || p.displayName === pref) ||
    list.find((p) => /xprinter/i.test(p.name + ' ' + (p.displayName || ''))) ||
    list.find((p) => p.isDefault) ||
    list[0]
  )
}

export function DevicesPage() {
  const { t } = useTranslation('pages')
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)
  const isElectron = detectPlatform() === 'electron'

  const [settings, setSettings] = useState<DeviceSettings | null>(null)
  const [printers, setPrinters] = useState<ElectronPrinterInfo[]>([])
  const [usbList, setUsbList] = useState<ElectronUsbDevice[]>([])
  const [printerStatus, setPrinterStatus] = useState<Status>('idle')
  const [scannerStatus, setScannerStatus] = useState<Status>('idle')
  const [syncing, setSyncing] = useState(false)
  const [testingPrint, setTestingPrint] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [saving, setSaving] = useState(false)
  const [agentStatus, setAgentStatus] = useState<Status>('idle')
  const [agentDetail, setAgentDetail] = useState('')
  const [starting, setStarting] = useState(false)

  const [scanBuf, setScanBuf] = useState('')
  const [lastScan, setLastScan] = useState('')
  const [scanHistory, setScanHistory] = useState<string[]>([])
  const lastKeyAt = useRef(0)
  const scanListening = useRef(true)

  const refreshAgentStatus = useEffectEvent(async () => {
    setAgentStatus('checking')
    const res = await pingLocalPrintAgent()
    if (res.ok) {
      setAgentStatus('ok')
      setAgentDetail(
        res.defaultPrinter
          ? `${res.detail || 'Windows'} · ${res.defaultPrinter}`
          : res.detail || 'Chop tayyor',
      )
    } else {
      setAgentStatus('fail')
      setAgentDetail(res.detail || 'Chop o‘chiq')
    }
  })

  const enablePrint = async () => {
    setStarting(true)
    setError('')
    setOk('')
    try {
      const res = await startPrintService()
      if (res.ok) {
        setOk(res.detail)
        setAgentStatus('ok')
        setAgentDetail(
          res.defaultPrinter
            ? `Windows · ${res.defaultPrinter}`
            : res.detail,
        )
        setPrinterStatus('ok')
        const picked = await loadLocalPrinters(
          res.defaultPrinter || settings?.printer_name || DEFAULT_WINDOWS_PRINTER,
        )
        if (picked && settings) {
          const name = normalizeWindowsPrinterName(picked)
          if (name !== settings.printer_name) {
            void save({ printer_name: name })
          }
        }
      } else {
        setError(res.detail)
        setAgentStatus('fail')
        setAgentDetail('Chop o‘chiq')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yoqish xatosi')
      setAgentStatus('fail')
    } finally {
      setStarting(false)
    }
  }

  const loadLocalPrinters = useEffectEvent(async (preferredName?: string) => {
    setPrinterStatus('checking')
    try {
      if (window.electronAPI?.listPrinters) {
        const res = await window.electronAPI.listPrinters()
        if (res.ok && res.printers.length) {
          setPrinters(res.printers)
          const match = pickBestPrinter(res.printers, preferredName)
          setPrinterStatus(match ? 'ok' : 'fail')
          return match?.name ?? null
        }
      }

      const agent = await listAgentPrinters()
      if (agent.ok && agent.printers.length) {
        const mapped: ElectronPrinterInfo[] = agent.printers.map((p) => ({
          name: p.name,
          displayName: p.displayName || p.name,
          description: p.description || '',
          status: 0,
          isDefault: Boolean(p.isDefault),
        }))
        setPrinters(mapped)
        const match = pickBestPrinter(mapped, preferredName)
        setPrinterStatus(match ? 'ok' : 'fail')
        return match?.name ?? null
      }

      setPrinters([
        {
          name: DEFAULT_WINDOWS_PRINTER,
          displayName: DEFAULT_WINDOWS_PRINTER,
          description: 'Windows',
          status: 0,
          isDefault: true,
        },
      ])
      setPrinterStatus('fail')
      return DEFAULT_WINDOWS_PRINTER
    } catch {
      setPrinters([])
      setPrinterStatus('fail')
      return null
    }
  })

  const load = useEffectEvent(async () => {
    if (!allowed) return
    setError('')
    try {
      const s = await api.getDeviceSettings()
      setSettings(s)
      void refreshAgentStatus()
      const picked = await loadLocalPrinters(s.printer_name)
      const normalized = normalizeWindowsPrinterName(picked || s.printer_name)
      if (normalized && normalized !== s.printer_name) {
        const next = await api.updateDeviceSettings({
          printer_name: normalized,
          printer_connection: s.printer_connection,
          paper_width_mm: s.paper_width_mm,
          auto_print: s.auto_print,
          scanner_enabled: s.scanner_enabled,
          scanner_name: s.scanner_name,
          scanner_suffix: s.scanner_suffix,
          scanner_max_interval_ms: s.scanner_max_interval_ms,
        })
        setSettings(next)
      }
      if (window.electronAPI?.listUsbDevices) {
        const usb = await window.electronAPI.listUsbDevices()
        if (usb.ok) setUsbList(usb.devices)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sozlama yuklanmadi')
    }
  })

  useEffect(() => {
    void load()
  }, [allowed])

  useEffect(() => {
    if (!allowed || !settings?.scanner_enabled) return
    const maxGap = settings.scanner_max_interval_ms || 50

    const onKey = (e: KeyboardEvent) => {
      if (!scanListening.current) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        const el = e.target as HTMLInputElement
        if (el.dataset?.scannerTest !== '1') return
      }

      const now = Date.now()
      if (now - lastKeyAt.current > maxGap * 3) {
        setScanBuf('')
      }
      lastKeyAt.current = now

      if (e.key === 'Enter') {
        e.preventDefault()
        setScanBuf((buf) => {
          const code = buf.trim()
          if (code.length >= 3) {
            setLastScan(code)
            setScanHistory((h) => [code, ...h.slice(0, 7)])
            setScannerStatus('ok')
            setOk(`Skaner: ${code}`)
          }
          return ''
        })
        return
      }
      if (e.key.length === 1) {
        setScanBuf((b) => b + e.key)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [allowed, settings?.scanner_enabled, settings?.scanner_max_interval_ms])

  const runSync = async () => {
    if (!settings) return
    setSyncing(true)
    setError('')
    setOk('')
    setPrinterStatus('checking')
    setScannerStatus('checking')

    let foundPrinter = false
    let printerName = normalizeWindowsPrinterName(settings.printer_name)
    let usbDevices: ElectronUsbDevice[] = []

    try {
      void refreshAgentStatus()
      const picked = await loadLocalPrinters(settings.printer_name)
      if (picked) {
        foundPrinter = true
        printerName = normalizeWindowsPrinterName(picked)
      }

      if (window.electronAPI?.listUsbDevices) {
        const usb = await window.electronAPI.listUsbDevices()
        if (usb.ok) {
          usbDevices = usb.devices
          setUsbList(usb.devices)
          const hasScan = usb.devices.some(
            (d) => d.kind === 'scanner' || /scan|hid|barcode/i.test(d.name),
          )
          if (hasScan && settings.scanner_enabled) setScannerStatus('ok')
        }
      } else if (settings.scanner_enabled) {
        setScannerStatus('ok')
      }

      const scannerReady = Boolean(settings.scanner_enabled)
      setPrinterStatus(foundPrinter ? 'ok' : 'fail')
      setScannerStatus(scannerReady ? 'ok' : 'idle')

      const syncRes = await api.syncDevices({
        printer_found: foundPrinter,
        scanner_ready: scannerReady,
        printer_name: printerName,
        note: [
          foundPrinter ? `Printer: ${printerName}` : 'Printer yo‘q',
          scannerReady ? 'Skaner HID tayyor' : 'Skaner o‘chirilgan',
          usbDevices.length ? `USB: ${usbDevices.length} ta` : null,
          agentStatus === 'ok' ? 'Chop xizmati OK' : 'Chop xizmati o‘chiq',
        ]
          .filter(Boolean)
          .join(' · '),
      })
      setSettings(syncRes.settings)
      setOk(syncRes.detail)
    } catch (err) {
      setPrinterStatus('fail')
      setScannerStatus('fail')
      setError(err instanceof Error ? err.message : 'Sinxronlash xatosi')
    } finally {
      setSyncing(false)
    }
  }

  const save = async (patch: Partial<DeviceSettings>) => {
    if (!settings) return
    setSaving(true)
    setError('')
    try {
      const next = await api.updateDeviceSettings({
        printer_name: normalizeWindowsPrinterName(
          patch.printer_name ?? settings.printer_name,
        ),
        printer_connection: patch.printer_connection ?? settings.printer_connection,
        paper_width_mm: patch.paper_width_mm ?? settings.paper_width_mm,
        auto_print: patch.auto_print ?? settings.auto_print,
        scanner_enabled: patch.scanner_enabled ?? settings.scanner_enabled,
        scanner_name: patch.scanner_name ?? settings.scanner_name,
        scanner_suffix: patch.scanner_suffix ?? settings.scanner_suffix,
        scanner_max_interval_ms:
          patch.scanner_max_interval_ms ?? settings.scanner_max_interval_ms,
      })
      setSettings(next)
      setOk('Saqlandi')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const testPrint = async () => {
    if (!settings) return
    const printerName = normalizeWindowsPrinterName(settings.printer_name)
    setTestingPrint(true)
    setError('')
    setOk('Chop…')
    await startPrintService().catch(() => null)
    await refreshAgentStatus()

    const now = new Date().toLocaleString('uz-UZ', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    const ticket: ReceiptTicketData = {
      check_label: 'Chek #TEST',
      datetime: now,
      shop_name: 'POS ISLOM MARKET',
      seller_name: '',
      customer_line: null,
      logo_url: null,
      logo_width_percent: 40,
      header_extra: ["Istiqbol ko'chasi 27", 'Tel: +99893511100'],
      show_items: true,
      show_totals: true,
      status_text: "TO'LANGAN",
      footer_lines: ['Xaridingiz uchun rahmat!'],
      total: '7,000',
      payment_label: 'Naqd pul',
      payment_method: 'cash',
      cash_amount: '7,000',
      card_amount: null,
      change_amount: null,
      discount: '5,000',
      qr_caption: 'QR kodni skaner qilib onlayn bron qiling',
      qr_image_data_url: null,
      market_url: null,
      items: [
        {
          name: 'Шоколадли батончик Chocotella, DARK 330 грамм',
          qty: '1',
          price: '12,000',
          total: '12,000',
        },
      ],
    }
    const preview: ReceiptPreview = {
      paper_width_mm: settings.paper_width_mm === 58 ? 58 : 80,
      chars_per_line: 32,
      line_count: 12,
      approx_height_mm: 120,
      lines: [],
      plain_text: `Chek #TEST\n${now}\nPOS ISLOM MARKET\nJAMI: 7,000`,
      sample_context: {},
      ticket,
    }

    try {
      const res = await printReceipt(preview, {
        deviceName: printerName,
        allowDialog: false,
      })
      if (res.ok) {
        setOk(`Sinov cheki yuborildi (${res.detail || printerName})`)
        setPrinterStatus('ok')
        setAgentStatus('ok')
        setAgentDetail(res.detail || `Windows · ${printerName}`)
        if (settings.printer_name !== printerName) {
          void save({ printer_name: printerName })
        }
      } else {
        setError(res.detail || 'Chop bo‘lmadi')
        setPrinterStatus('fail')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test chop xatosi')
      setPrinterStatus('fail')
    } finally {
      setTestingPrint(false)
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title={t('devices.title', { defaultValue: 'Uskunalar' })}
      description={t('devices.description', {
        defaultValue:
          'Printer va skaner: sozlama, USB sync, sinov cheki. Tarozi, pul quti, mijoz displeyi — tez kunda (placeholder).',
      })}
    >
      <div className="space-y-4">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}
        {ok ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {ok}
          </div>
        ) : null}

        {agentStatus === 'fail' ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">Chop o‘chiq</p>
                <p className="mt-1 text-amber-900/90">
                  <strong>Xprinter XP-365B</strong> uchun bir marta «Yoqish» — o‘rnatish yo‘q,
                  oyna yo‘q.
                </p>
              </div>
              <Button type="button" disabled={starting} onClick={() => void enablePrint()}>
                {starting ? 'Yoqilmoqda…' : 'Yoqish'}
              </Button>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3">
          {agentStatus !== 'ok' ? (
            <Button type="button" disabled={starting} onClick={() => void enablePrint()}>
              {starting ? 'Yoqilmoqda…' : 'Yoqish'}
            </Button>
          ) : null}
          <Button type="button" disabled={syncing || !settings} onClick={() => void runSync()}>
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
            {syncing ? 'Sinxron…' : 'Sinxronlash'}
          </Button>
          <p className="text-xs text-slate-500">
            Windows: <strong>Xprinter XP-365B</strong> · 80 mm · oynasiz
          </p>
          {settings?.last_sync_at ? (
            <p className="ml-auto text-[11px] text-slate-400">
              Oxirgi sync: {new Date(settings.last_sync_at).toLocaleString('uz-UZ')}
            </p>
          ) : null}
        </div>

        {!settings ? (
          <p className="text-sm text-slate-500">{t('common:loading')}</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <Box title="Chek printer" actions={<StatusPill status={printerStatus} />}>
              <div className="mb-3 flex items-start gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Printer size={22} />
                </span>
                <div className="min-w-0 flex-1 text-sm text-slate-600">
                  <p>
                    Windows dagi <strong>Xprinter XP-365B</strong> orqali oynasiz chop. «Yoqish»
                    — o‘rnatishsiz.
                  </p>
                </div>
              </div>

              <label className="mb-1 block text-xs font-medium text-slate-600">
                Printer (Windows)
              </label>
              {printers.length > 0 ? (
                <select
                  className="mb-3 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  value={normalizeWindowsPrinterName(settings.printer_name)}
                  onChange={(e) => {
                    const name = normalizeWindowsPrinterName(e.target.value)
                    setSettings({ ...settings, printer_name: name })
                    setPrinterStatus('ok')
                    void save({ printer_name: name })
                  }}
                >
                  {!printers.some(
                    (p) =>
                      p.name === normalizeWindowsPrinterName(settings.printer_name),
                  ) && settings.printer_name ? (
                    <option value={normalizeWindowsPrinterName(settings.printer_name)}>
                      {normalizeWindowsPrinterName(settings.printer_name)}
                    </option>
                  ) : null}
                  {printers.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.displayName || p.name}
                      {p.isDefault ? ' (default)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  Printer topilmadi. «Yoqish», keyin Sinxronlash.
                </p>
              )}

              <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">Chop holati</span>
                  <StatusPill status={agentStatus} />
                </div>
                <p>{agentDetail || (isElectron ? 'Electron' : 'Windows')}</p>
              </div>

              <div className="mb-3 flex flex-wrap gap-2">
                {[58, 80].map((mm) => (
                  <button
                    key={mm}
                    type="button"
                    className={`rounded-xl px-3 py-1.5 text-sm font-medium ${
                      settings.paper_width_mm === mm
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                    onClick={() => {
                      setSettings({ ...settings, paper_width_mm: mm })
                      void save({ paper_width_mm: mm })
                    }}
                  >
                    {mm} mm
                  </button>
                ))}
              </div>

              <label className="mb-3 flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={settings.auto_print}
                  onChange={(e) => {
                    setSettings({ ...settings, auto_print: e.target.checked })
                    void save({ auto_print: e.target.checked })
                  }}
                />
                Savdodan keyin avto-chop
              </label>

              <Button
                type="button"
                variant="secondary"
                disabled={testingPrint || saving}
                onClick={() => void testPrint()}
              >
                <Printer size={14} />
                {testingPrint ? 'Chop…' : 'Sinov cheki'}
              </Button>
            </Box>

            <Box title="Shtrix-kod skaner" actions={<StatusPill status={scannerStatus} />}>
              <div className="mb-3 flex items-start gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-100 text-sky-700">
                  <ScanBarcode size={22} />
                </span>
                <div className="min-w-0 flex-1 text-sm text-slate-600">
                  USB HID (klaviatura emulyatsiya). Kodni skanerlang — Enter bilan tugaydi.
                </div>
              </div>

              <Input
                label="Skaner nomi (ixtiyoriy)"
                value={settings.scanner_name}
                onChange={(e) => setSettings({ ...settings, scanner_name: e.target.value })}
                onBlur={() => void save({ scanner_name: settings.scanner_name })}
              />

              <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={settings.scanner_enabled}
                  onChange={(e) => {
                    setSettings({ ...settings, scanner_enabled: e.target.checked })
                    void save({ scanner_enabled: e.target.checked })
                  }}
                />
                Skaner yoqilgan
              </label>

              <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium text-slate-600">Skaner testi</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Shu yerga fokusus qo‘yib skanerlang yoki kod yozib Enter bosing.
                </p>
                <input
                  data-scanner-test="1"
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
                  placeholder="Barcode…"
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return
                    e.preventDefault()
                    const v = (e.target as HTMLInputElement).value.trim()
                    if (v.length < 3) return
                    setLastScan(v)
                    setScanHistory((h) => [v, ...h.slice(0, 7)])
                    setScannerStatus('ok')
                    setOk(`Skaner test: ${v}`)
                    ;(e.target as HTMLInputElement).value = ''
                  }}
                />
                {lastScan ? (
                  <p className="mt-2 font-mono text-sm text-emerald-800">Oxirgi: {lastScan}</p>
                ) : null}
                {scanHistory.length > 1 ? (
                  <ul className="mt-2 space-y-0.5 text-[11px] text-slate-500">
                    {scanHistory.slice(1).map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                ) : null}
                {scanBuf ? (
                  <p className="mt-1 text-[10px] text-slate-400">Buffer: {scanBuf}</p>
                ) : null}
              </div>
            </Box>
          </div>
        )}

        {usbList.length > 0 ? (
          <Box title="USB / PnP qurilmalar">
            <ul className="divide-y divide-slate-100 text-sm">
              {usbList.map((d) => (
                <li key={d.instanceId || d.name} className="flex items-center gap-2 py-2">
                  <Usb size={14} className="shrink-0 text-slate-400" />
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-800">
                    {d.name}
                  </span>
                  <span className="text-[11px] uppercase text-slate-400">{d.kind}</span>
                  <span className="text-[11px] text-slate-500">{d.status}</span>
                </li>
              ))}
            </ul>
          </Box>
        ) : null}

        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-700">Tez kunda</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                icon: Scale,
                title: 'Tarozi',
                desc: 'COM/USB og‘irlik o‘qish, kg × narx.',
              },
              {
                icon: Wallet,
                title: 'Pul qutisi',
                desc: 'Savdo yopilganda avtomatik ochilish (cash drawer).',
              },
              {
                icon: Monitor,
                title: 'Mijoz displeyi',
                desc: 'Ikkinchi ekranda jami summa va mahsulot.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 p-4 opacity-90"
              >
                <div className="flex items-center gap-2">
                  <item.icon size={18} className="text-slate-400" />
                  <p className="font-medium text-slate-700">{item.title}</p>
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                    <CircleDashed size={10} />
                    Tez kunda
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
          <CheckCircle2 size={12} />
          Xprinter XP-365B · Yoqish → Sinov cheki (o‘rnatish yo‘q)
        </p>
      </div>
    </PageShell>
  )
}
