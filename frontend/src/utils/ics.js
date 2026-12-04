/**
 * Genera y descarga un .ics para añadir un acto al calendario del móvil.
 * Las horas van en hora local «flotante» (sin zona), que es como se citan los
 * actos: «a las 19:00» allá donde esté la banda.
 */
const pad = (n) => String(n).padStart(2, '0')
const stamp = (date) =>
  `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`
const escape = (text = '') => String(text).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => `\\${c}`)

export function downloadEventIcs({ id, nombre, fecha_hora, lugar, descripcion, association }, durationHours = 2) {
  const start = new Date(fecha_hora)
  const end = new Date(start.getTime() + durationHours * 3600 * 1000)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FlowBand//ES',
    'BEGIN:VEVENT',
    `UID:flowband-event-${id}@flowband`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(association ? `${nombre} · ${association}` : nombre)}`,
    lugar ? `LOCATION:${escape(lugar)}` : null,
    descripcion ? `DESCRIPTION:${escape(descripcion)}` : null,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean)

  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.ics`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
