import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { Keyboard, KeyboardResize } from '@capacitor/keyboard'
import { App as CapApp } from '@capacitor/app'

let deferredPrompt: any = null

export function initNativePlatform() {
  if (typeof window === 'undefined') return

  // 1. Capacitor Native (Android APK / iOS)
  if (Capacitor.isNativePlatform()) {
    try {
      // Status bar setup: clean light background with crisp dark icons (Style.Light)
      StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {})
      StatusBar.setStyle({ style: Style.Light }).catch(() => {})
      if (Capacitor.getPlatform() === 'android') {
        StatusBar.setBackgroundColor({ color: '#ffffff' }).catch(() => {})
      }
    } catch {
      // Ignore if not supported
    }

    try {
      // Keyboard setup
      Keyboard.setResizeMode({ mode: KeyboardResize.Body }).catch(() => {})
    } catch {
      // Ignore
    }

    try {
      // Android Hardware Back button handling (Play Store requirement)
      CapApp.addListener('backButton', ({ canGoBack }) => {
        if (canGoBack) {
          window.history.back()
        } else {
          CapApp.exitApp()
        }
      })
    } catch {
      // Ignore
    }
  }

  // 2. Web PWA Service Worker Registration
  if (
    'serviceWorker' in navigator &&
    !window.electronAPI &&
    (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          console.log('[PWA] ServiceWorker registered with scope:', reg.scope)
        })
        .catch((err) => {
          console.warn('[PWA] ServiceWorker registration failed:', err)
        })
    })
  }

  // 3. PWA Install Prompt Capture
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e
    window.dispatchEvent(new CustomEvent('pwa-install-ready'))
  })
}

export function promptPwaInstall(): Promise<boolean> {
  if (!deferredPrompt) return Promise.resolve(false)
  deferredPrompt.prompt()
  return deferredPrompt.userChoice.then((choiceResult: { outcome: string }) => {
    deferredPrompt = null
    return choiceResult.outcome === 'accepted'
  })
}

export function isPwaInstallable(): boolean {
  return Boolean(deferredPrompt)
}
