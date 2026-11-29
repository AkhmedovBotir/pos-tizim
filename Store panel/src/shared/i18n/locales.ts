export const LOCALES = ['uz', 'uz-Cyrl', 'ru'] as const
export type AppLocale = (typeof LOCALES)[number]

export const LOCALE_STORAGE_KEY = 'pos_locale'

export const LOCALE_LABELS: Record<AppLocale, string> = {
  uz: 'O‘zbek',
  'uz-Cyrl': 'Ўзбек',
  ru: 'Русский',
}

export const LOCALE_SHORT: Record<AppLocale, string> = {
  uz: 'UZ',
  'uz-Cyrl': 'ЎЗ',
  ru: 'RU',
}

export function normalizeLocale(raw: string | null | undefined): AppLocale {
  const v = (raw || '').trim()
  if (v === 'uz-Cyrl' || v === 'uz_Cyrl' || v === 'cyrl' || v === 'oz') return 'uz-Cyrl'
  if (v === 'ru' || v.startsWith('ru')) return 'ru'
  if (v === 'uz' || v.startsWith('uz')) return 'uz'
  return 'uz'
}

export function getStoredLocale(): AppLocale {
  if (typeof window === 'undefined') return 'uz'
  try {
    return normalizeLocale(localStorage.getItem(LOCALE_STORAGE_KEY))
  } catch {
    return 'uz'
  }
}

export function setStoredLocale(lng: AppLocale) {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, lng)
  } catch {
    // ignore
  }
}
