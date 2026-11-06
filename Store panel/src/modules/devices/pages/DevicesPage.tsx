import { useEffect, useEffectEvent, useRef, useState } from 'react'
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
} from '@/shared/lib/api'
import {
  detectPlatform,
  type ElectronPrinterInfo,
  type ElectronUsbDevice,
} from '@/shared/lib/platform'
import { useAuth } from '@/shared/auth/AuthContext'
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

export function DevicesPage() {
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

  // Scanner test (HID keyboard wedge)
  const [scanBuf, setScanBuf] = useState('')
  const [lastScan, setLastScan] = useState('')
  const [scanHistory, setScanHistory] = useState<string[]>([])
  const lastKeyAt = useRef(0)
  const scanListening = useRef(true)

  const load = useEffectEvent(async () => {
    if (!allowed) return
    setError('')
    try {
      const s = await api.getDeviceSettings()
      setSettings(s)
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
      // Form inputlarda faqat test maydonida emas — global HID skaner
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
    let printerName = settings.printer_name
    let usbDevices: ElectronUsbDevice[] = []

    try {
      if (window.electronAPI?.listPrinters) {
        const res = await window.electronAPI.listPrinters()
        if (res.ok) {
          setPrinters(res.printers)
          const match =
            res.printers.find(
              (p) =>
                p.name === settings.printer_name ||
                p.displayName === settings.printer_name,
            ) ||
            res.printers.find((p) => /xprinter|thermal|pos/i.test(p.name)) ||
            res.printers.find((p) => p.isDefault)
          if (match) {
            foundPrinter = true
            printerName = match.name
          } else if (res.printers.length) {
            foundPrinter = true
            printerName = res.printers[0].name
          }
        }
      } else {
        // Brauzer: qo‘lda tanlangan nomni «mavjud» deb hisoblaymiz
        foundPrinter = Boolean(settings.printer_name.trim())
        setPrinters([])
      }

      if (window.electronAPI?.listUsbDevices) {
        const usb = await window.electronAPI.listUsbDevices()
        if (usb.ok) {
          usbDevices = usb.devices
          setUsbList(usb.devices)
          const hasScan = usb.devices.some((d) => d.kind === 'scanner' || /scan|hid|barcode/i.test(d.name))
          if (hasScan && settings.scanner_enabled) setScannerStatus('ok')
        }
      } else {
        setUsbList([])
        // Web: skaner HID — tayyor deb belgilaymiz (test bilan tasdiqlanadi)
        if (settings.scanner_enabled) setScannerStatus('ok')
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
        printer_name: patch.printer_name ?? settings.printer_name,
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
    setTestingPrint(true)
    setError('')
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>
      @page { size: ${settings.paper_width_mm}mm 80mm; margin: 0; }
      body { font-family: Consolas, monospace; font-size: 12px; width: ${settings.paper_width_mm - 4}mm; margin: 0 auto; padding: 3mm; }
      h1 { font-size: 14px; text-align: center; margin: 4px 0; }
      p { margin: 2px 0; text-align: center; }
      hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
    </style></head><body>
      <h1>SINOV CHEKI</h1>
      <p>${settings.printer_name}</p>
      <hr>
      <p>Uskunalar moduli — test</p>
      <p>${new Date().toLocaleString('uz-UZ')}</p>
      <hr>
      <p>OK</p>
    </body></html>`

    try {
      if (window.electronAPI?.printSilent) {
        const res = await window.electronAPI.printSilent({
          html,
          deviceName: settings.printer_name,
          paperWidthMm: settings.paper_width_mm,
        })
        if (res.ok) {
          setOk('Sinov cheki yuborildi')
          setPrinterStatus('ok')
        } else {
          setError(res.error || 'Chop xatosi')
          setPrinterStatus('fail')
        }
      } else {
        // Brauzer iframe print
        const iframe = document.createElement('iframe')
        iframe.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;border:0'
        document.body.appendChild(iframe)
        const doc = iframe.contentDocument
        if (doc) {
          doc.open()
          doc.write(html)
          doc.close()
          iframe.contentWindow?.focus()
          iframe.contentWindow?.print()
        }
        setTimeout(() => iframe.remove(), 800)
        setOk('Chop oynasi ochildi — printerni tanlang')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test chop xatosi')
    } finally {
      setTestingPrint(false)
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title="Uskunalar"
      description="Printer va skanerni tanlash, sinxronlash va test. Pul quti, displey, tarozi — tez kunda."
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

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <Button type="button" disabled={syncing || !settings} onClick={() => void runSync()}>
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
            {syncing ? 'Sinxron…' : 'Sinxronlash'}
          </Button>
          <p className="text-xs text-slate-500">
            {isElectron
              ? 'Electron: USB va tizim printerlari tekshiriladi'
              : 'Brauzer: printer nomini tanlang; to‘liq USB uchun Electron tavsiya'}
          </p>
          {settings?.last_sync_at ? (
            <p className="ml-auto text-[11px] text-slate-400">
              Oxirgi sync: {new Date(settings.last_sync_at).toLocaleString('uz-UZ')}
            </p>
          ) : null}
        </div>

        {!settings ? (
          <p className="text-sm text-slate-500">Yuklanmoqda…</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Printer */}
            <Box
              title="Chek printer"
              actions={<StatusPill status={printerStatus} />}
            >
              <div className="mb-3 flex items-start gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Printer size={22} />
                </span>
                <div className="min-w-0 flex-1 text-sm text-slate-600">
                  <p>Termal chek (masalan Xprinter XP-365B). USB orqali tizim printeri.</p>
                </div>
              </div>

              <label className="mb-1 block text-xs font-medium text-slate-600">
                Printer nomi
              </label>
              {printers.length > 0 ? (
                <select
                  className="mb-3 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  value={settings.printer_name}
                  onChange={(e) => {
                    const name = e.target.value
                    setSettings({ ...settings, printer_name: name })
                    void save({ printer_name: name })
                  }}
                >
                  {!printers.some((p) => p.name === settings.printer_name) ? (
                    <option value={settings.printer_name}>{settings.printer_name}</option>
                  ) : null}
                  {printers.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.displayName || p.name}
                      {p.isDefault ? ' (default)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  className="mb-3"
                  value={settings.printer_name}
                  onChange={(e) =>
                    setSettings({ ...settings, printer_name: e.target.value })
                  }
                  onBlur={() => void save({ printer_name: settings.printer_name })}
                />
              )}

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

            {/* Scanner */}
            <Box
              title="Shtrix-kod skaner"
              actions={<StatusPill status={scannerStatus} />}
            >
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
                onChange={(e) =>
                  setSettings({ ...settings, scanner_name: e.target.value })
                }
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
                  <p className="mt-2 font-mono text-sm text-emerald-800">
                    Oxirgi: {lastScan}
                  </p>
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

        {/* USB list */}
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

        {/* Tez kunda */}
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
          To‘liq USB aniqlash uchun: <code className="rounded bg-slate-100 px-1">npm run electron:dev</code>
        </p>
      </div>
    </PageShell>
  )
}
