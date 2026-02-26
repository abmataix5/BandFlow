import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import es from './locales/es.json'
import ca from './locales/ca.json'
import en from './locales/en.json'

const LANG_KEY = 'flowband_lang'

export const languages = [
  { code: 'es', label: 'Castellano' },
  { code: 'ca', label: 'Català' },
  { code: 'en', label: 'English' },
]

const savedLang = localStorage.getItem(LANG_KEY) || 'es'

i18n.use(initReactI18next).init({
  resources: { es: { translation: es }, ca: { translation: ca }, en: { translation: en } },
  lng: savedLang,
  fallbackLng: 'es',
  interpolation: { escapeValue: false },
})

i18n.on('languageChanged', (lng) => {
  localStorage.setItem(LANG_KEY, lng)
})

export default i18n
