/** Etiquetas traducidas de los campos de un acto (tipo, transporte, uniforme). */
const TIPO = { ensayo: 'tipoEnsayo', concierto: 'tipoConcierto', calle: 'tipoCalle', personalizado: 'tipoPersonalizado' }
const TRANSPORTE = { bus: 'transporteBus', coche: 'transporteCoche', sin: 'transporteSin' }
const UNIFORME = {
  verano: 'uniformeVerano',
  chaqueta: 'uniformeChaqueta',
  completo: 'uniformeCompleto',
  camiseta: 'uniformeCamiseta',
  personalizado: 'uniformePersonalizado',
}

export const eventTypeLabel = (event, t) =>
  event.tipo === 'personalizado' && event.tipo_personalizado
    ? event.tipo_personalizado
    : t(`eventsPage.${TIPO[event.tipo] ?? 'tipoEnsayo'}`)

export const transportLabel = (value, t) => (value ? t(`eventsPage.${TRANSPORTE[value]}`) : null)

export const uniformLabel = (value, t, custom = null) =>
  value ? (value === 'personalizado' && custom ? custom : t(`eventsPage.${UNIFORME[value]}`)) : null

/** Enlace de Google Maps para un lugar. */
export const mapsUrl = (place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`
