import { api } from '../../lib/api'

const base = (associationIdOrSlug) => `/associations/${associationIdOrSlug}/events`

export async function fetchEvents(token, associationIdOrSlug, params = {}, options) {
  const { per_page, page, from, to, filter, tipo, tipos, sort } = params
  const data = await api.get(base(associationIdOrSlug), {
    ...options,
    token,
    params: { per_page, page, from, to, filter, tipo, tipos, sort },
    errorMessage: 'Error al cargar eventos',
  })
  return {
    events: data.events || [],
    pagination: data.pagination || null,
  }
}

export async function fetchEvent(token, associationIdOrSlug, eventId, options) {
  const data = await api.get(`${base(associationIdOrSlug)}/${eventId}`, {
    ...options,
    token,
    errorMessage: 'Evento no encontrado',
  })
  return data.event
}

export async function createEvent(token, associationIdOrSlug, payload) {
  const data = await api.post(base(associationIdOrSlug), payload, { token, errorMessage: 'Error al crear evento' })
  return data.event
}

export async function updateEvent(token, associationIdOrSlug, eventId, payload) {
  const data = await api.patch(`${base(associationIdOrSlug)}/${eventId}`, payload, {
    token,
    errorMessage: 'Error al actualizar',
  })
  return data.event
}

export async function deleteEvent(token, associationIdOrSlug, eventId) {
  await api.delete(`${base(associationIdOrSlug)}/${eventId}`, { token, errorMessage: 'Error al eliminar' })
}

export async function updateAttendance(token, associationIdOrSlug, eventId, members) {
  const data = await api.patch(
    `${base(associationIdOrSlug)}/${eventId}/attendance`,
    { members },
    { token, errorMessage: 'Error al actualizar asistencia' },
  )
  return data.event
}

/** Solo los datos de cobro del acto (lo usa la tesorería). */
export async function updateEventPayment(token, associationIdOrSlug, eventId, payload) {
  const data = await api.patch(`${base(associationIdOrSlug)}/${eventId}/payment`, payload, {
    token,
    errorMessage: 'Error al guardar el cobro',
  })
  return data.event
}

/** Convocatoria inteligente: guarda la plantilla y devuelve la propuesta de músicos. */
export async function proposeConvocation(token, associationIdOrSlug, eventId, { plantilla, criterio }) {
  const data = await api.post(`${base(associationIdOrSlug)}/${eventId}/proposal`, { plantilla, criterio }, {
    token,
    errorMessage: 'No se ha podido calcular la propuesta',
  })
  return data.propuesta
}
