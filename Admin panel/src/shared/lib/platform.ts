export type AppPlatform = 'web' | 'electron' | 'capacitor'

declare global {
  interface Window {
    electronAPI?: {
      platform: string
      getVersion: () => Promise<string>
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
