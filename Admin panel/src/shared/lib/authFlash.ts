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

export function redirectToLogin(message = 'Sessiya tugagan yoki kirilmagan. Qayta kiring.') {
  if (typeof window === 'undefined') return
  const path = `${window.location.pathname}${window.location.hash}`
  if (/\/login(\/|$|\?|#)/.test(path)) return
  setAuthFlash(message)
  window.location.assign('/login')
}
