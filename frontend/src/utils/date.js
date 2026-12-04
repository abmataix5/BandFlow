import { es, ca, enGB } from 'date-fns/locale'

const DATE_FNS_LOCALES = { es, ca, en: enGB }
const INTL_LOCALES = { es: 'es-ES', ca: 'ca-ES', en: 'en-GB' }

/** Locale de date-fns para el idioma activo de i18n. */
export const getDateFnsLocale = (language) => DATE_FNS_LOCALES[language] || es

/** Etiqueta BCP 47 para `Intl` / `toLocaleDateString`. */
export const getIntlLocale = (language) => INTL_LOCALES[language] || INTL_LOCALES.es
