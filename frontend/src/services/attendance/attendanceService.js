import { api } from '../../lib/api'

const base = (slug) => `/associations/${slug}`

/** Código del QR de asistencia de un acto (se crea la primera vez). */
export async function fetchCheckinCode(token, slug, eventId, options) {
  const data = await api.get(`${base(slug)}/events/${eventId}/checkin-code`, { ...options, token, errorMessage: 'No se ha podido generar el QR' })
  return data.checkin
}

/** Cambia el código: el QR anterior deja de funcionar. */
export async function regenerateCheckinCode(token, slug, eventId) {
  const data = await api.post(`${base(slug)}/events/${eventId}/checkin-code`, {}, { token, errorMessage: 'No se ha podido cambiar el QR' })
  return data.checkin
}

/** El músico ficha al escanear el QR. */
export async function checkIn(token, code) {
  return api.post(`/checkin/${encodeURIComponent(code)}`, {}, { token, errorMessage: 'No se ha podido fichar' })
}

export async function fetchAttendanceStats(token, slug, { desde, hasta, tipo } = {}, options) {
  const data = await api.get(`${base(slug)}/attendance/stats`, {
    ...options,
    token,
    params: { desde, hasta, tipo },
    errorMessage: 'Error al cargar la asistencia',
  })
  return data.stats
}
