import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

import {
  getStoredLocale,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  setStoredLocale,
  type AppLocale,
} from './locales'

import uzCommon from './locales/uz/common.json'
import uzLayout from './locales/uz/layout.json'
import uzAuth from './locales/uz/auth.json'
import uzNav from './locales/uz/nav.json'
import uzErrors from './locales/uz/errors.json'
import uzShifts from './locales/uz/shifts.json'
import uzSales from './locales/uz/sales.json'
import uzEreceipt from './locales/uz/ereceipt.json'
import uzPages from './locales/uz/pages.json'

import cyrlCommon from './locales/uz-Cyrl/common.json'
import cyrlLayout from './locales/uz-Cyrl/layout.json'
import cyrlAuth from './locales/uz-Cyrl/auth.json'
import cyrlNav from './locales/uz-Cyrl/nav.json'
import cyrlErrors from './locales/uz-Cyrl/errors.json'
import cyrlShifts from './locales/uz-Cyrl/shifts.json'
import cyrlSales from './locales/uz-Cyrl/sales.json'
import cyrlEreceipt from './locales/uz-Cyrl/ereceipt.json'
import cyrlPages from './locales/uz-Cyrl/pages.json'

import ruCommon from './locales/ru/common.json'
import ruLayout from './locales/ru/layout.json'
import ruAuth from './locales/ru/auth.json'
import ruNav from './locales/ru/nav.json'
import ruErrors from './locales/ru/errors.json'
import ruShifts from './locales/ru/shifts.json'
import ruSales from './locales/ru/sales.json'
import ruEreceipt from './locales/ru/ereceipt.json'
import ruPages from './locales/ru/pages.json'

const resources = {
  uz: {
    common: uzCommon,
    layout: uzLayout,
    auth: uzAuth,
    nav: uzNav,
    errors: uzErrors,
    shifts: uzShifts,
    sales: uzSales,
    ereceipt: uzEreceipt,
    pages: uzPages,
  },
  'uz-Cyrl': {
    common: cyrlCommon,
    layout: cyrlLayout,
    auth: cyrlAuth,
    nav: cyrlNav,
    errors: cyrlErrors,
    shifts: cyrlShifts,
    sales: cyrlSales,
    ereceipt: cyrlEreceipt,
    pages: cyrlPages,
  },
  ru: {
    common: ruCommon,
    layout: ruLayout,
    auth: ruAuth,
    nav: ruNav,
    errors: ruErrors,
    shifts: ruShifts,
    sales: ruSales,
    ereceipt: ruEreceipt,
    pages: ruPages,
  },
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    lng: getStoredLocale(),
    fallbackLng: 'uz',
    supportedLngs: ['uz', 'uz-Cyrl', 'ru'],
    ns: ['common', 'layout', 'auth', 'nav', 'errors', 'shifts', 'sales', 'ereceipt', 'pages'],
    defaultNS: 'common',
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage'],
      lookupLocalStorage: LOCALE_STORAGE_KEY,
      caches: ['localStorage'],
    },
  })

i18n.on('languageChanged', (lng) => {
  setStoredLocale(normalizeLocale(lng))
  if (typeof document !== 'undefined') {
    document.documentElement.lang = normalizeLocale(lng)
  }
})

export function getApiLocale(): AppLocale {
  return normalizeLocale(i18n.language)
}

export async function changeAppLocale(lng: AppLocale) {
  setStoredLocale(lng)
  await i18n.changeLanguage(lng)
}

export default i18n
