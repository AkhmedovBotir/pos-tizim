import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'uz.pos.store',
  appName: 'POS Store',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    hostname: 'store.milliycrm.uz',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#059669',
    buildOptions: {
      releaseType: 'APK',
    },
  },
  ios: {
    contentInset: 'always',
    backgroundColor: '#059669',
    preferredContentMode: 'mobile',
  },
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#ffffff',
      overlaysWebView: false,
    },
    Keyboard: {
      resize: 'body',
      resizeOnFullScreen: true,
    },
  },
}

export default config
