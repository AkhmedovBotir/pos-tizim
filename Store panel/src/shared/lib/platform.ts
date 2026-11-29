export type AppPlatform = 'web' | 'electron' | 'capacitor'

export type ElectronPrinterInfo = {
  name: string
  displayName: string
  description: string
  status: number
  isDefault: boolean
}

export type ElectronUsbDevice = {
  name: string
  className: string
  status: string
  instanceId: string
  kind: 'printer' | 'scanner' | 'usb'
}

declare global {
  interface Window {
    electronAPI?: {
      platform: string
      getVersion: () => Promise<string>
      printSilent?: (payload: {
        html: string
        deviceName?: string
        paperWidthMm?: number
      }) => Promise<{ ok: boolean; error?: string | null }>
      listPrinters?: () => Promise<{
        ok: boolean
        printers: ElectronPrinterInfo[]
        error?: string
      }>
      listUsbDevices?: () => Promise<{
        ok: boolean
        devices: ElectronUsbDevice[]
        error?: string
        note?: string
      }>
      ensurePrintService?: () => Promise<{
        ok: boolean
        port?: number
        already?: boolean
        detail?: string
        autostart?: boolean
      }>
    }
  }
}

export function detectPlatform(): AppPlatform {
  if (typeof window === 'undefined') return 'web'
  if (window.electronAPI) return 'electron'
  const cap = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
  if (cap?.isNativePlatform?.()) return 'capacitor'
  return 'web'
}

export function isNativeShell(): boolean {
  const platform = detectPlatform()
  return platform === 'electron' || platform === 'capacitor'
}
