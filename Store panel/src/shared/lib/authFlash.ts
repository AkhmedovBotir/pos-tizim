import i18n from '@/shared/i18n'

const FLASH_KEY = 'pos_auth_flash'

export function setAuthFlash(message: string) {
  try {
    sessionStorage.setItem(FLASH_KEY, message)
  } catch {
    /* ignore */
  }
}

export function consumeAuthFlash(): string | null {
  try {
    const msg = sessionStorage.getItem(FLASH_KEY)
    if (msg) sessionStorage.removeItem(FLASH_KEY)
    return msg
  } catch {
    return null
  }
}

export function redirectToLogin(message?: string) {
  if (typeof window === 'undefined') return
  const path = `${window.location.pathname}${window.location.hash}`
  if (/\/login(\/|$|\?|#)/.test(path)) return
  setAuthFlash(
    message ||
      i18n.t('auth:sessionMissing', {
        defaultValue: 'Sessiya tugagan yoki kirilmagan. Qayta kiring.',
      }),
  )
  window.location.assign('/login')
}
