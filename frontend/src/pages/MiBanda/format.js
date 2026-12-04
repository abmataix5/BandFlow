import { format, isToday, isTomorrow, parseISO } from 'date-fns'
import { getDateFnsLocale } from '../../utils/date'
import { formatEuro } from '../../utils/money'

/** Las importaciones sin hora quedan a las 00:00: se muestra «hora por confirmar». */
export const timeUnknown = (iso) => iso?.slice(11, 16) === '00:00'

/** Formatos de fecha y dinero del área del músico, en el idioma activo. */
export function useMbFormat(i18n, t) {
  const locale = getDateFnsLocale(i18n.language)
  const parse = (iso) => (typeof iso === 'string' ? parseISO(iso) : iso)

  return {
    eur: (value) => formatEuro(value, i18n.language),
    day: (iso) => format(parse(iso), 'd', { locale }),
    monthShort: (iso) => format(parse(iso), 'MMM', { locale }).replace('.', ''),
    weekday: (iso) => format(parse(iso), 'EEEE', { locale }),
    weekdayShort: (iso) => format(parse(iso), 'EEE', { locale }).replace('.', ''),
    time: (iso) => format(parse(iso), 'HH:mm', { locale }),
    date: (iso) => format(parse(iso), 'd MMM yyyy', { locale }),
    long: (iso) => format(parse(iso), "EEEE d 'de' MMMM", { locale }),
    month: (iso) => format(parse(iso), 'MMMM yyyy', { locale }),
    /** «Hoy», «Mañana» o el día de la semana. */
    when: (iso) => {
      const date = parse(iso)
      if (isToday(date)) return t('myBand.today')
      if (isTomorrow(date)) return t('myBand.tomorrow')
      return format(date, 'EEEE', { locale })
    },
  }
}
