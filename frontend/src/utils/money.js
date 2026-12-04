import { getIntlLocale } from './date'

/** 1234.5 → «1.234,50 €» según el idioma activo. */
export function formatEuro(value, language = 'es') {
  return new Intl.NumberFormat(getIntlLocale(language), {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(Number(value) || 0)
}
