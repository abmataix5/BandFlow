import { format, parseISO } from 'date-fns'
import { getDateFnsLocale } from '../../../utils/date'
import { formatEuro } from '../../../utils/money'

/** Formateadores ligados al idioma activo para las páginas de tesorería. */
export function useFinanceFormat(i18n) {
  const locale = getDateFnsLocale(i18n.language)
  return {
    eur: (value) => formatEuro(value, i18n.language),
    date: (iso) => (iso ? format(parseISO(iso), 'd MMM yyyy', { locale }) : '—'),
    month: (yyyyMm) => format(parseISO(`${yyyyMm}-01`), 'MMMM yyyy', { locale }),
  }
}

/** Claves de aviso de la API → clave de traducción. */
export const WARNING_KEYS = {
  sin_importe: 'finances.warnNoAmount',
  no_cobrado: 'finances.warnNotCollected',
  sin_lista: 'finances.warnNoRollCall',
  sin_participantes: 'finances.warnNoParticipants',
  coches_sin_conductor: 'finances.warnCarsWithoutDriver',
}

/** Categorías de ingresos y gastos (las mismas que acepta la API). */
export const CATEGORIES = {
  ingreso: ['cuotas_socios', 'subvencion', 'donacion', 'patrocinio', 'loteria', 'venta', 'otros'],
  gasto: ['material', 'reparaciones', 'partituras', 'uniformes', 'transporte', 'alquiler', 'seguros', 'formacion', 'comidas', 'otros'],
}

export const METHODS = ['efectivo', 'transferencia', 'tarjeta', 'bizum', 'otro']
