import { api, download } from '../../lib/api'

const base = (slug) => `/associations/${slug}/me`

export async function fetchMyHome(token, slug, options) {
  return api.get(base(slug), { ...options, token, errorMessage: 'Error al cargar tu área' })
}

export async function fetchMyEvents(token, slug, scope = 'proximos', options) {
  const data = await api.get(`${base(slug)}/events`, { ...options, token, params: { scope }, errorMessage: 'Error al cargar tus actos' })
  return data.events || []
}

export async function fetchMyEvent(token, slug, eventId, options) {
  const data = await api.get(`${base(slug)}/events/${eventId}`, { ...options, token, errorMessage: 'Acto no encontrado' })
  return data.event
}

/** Voy / no puedo ir (con un motivo opcional, que llega a la dirección). */
export async function respondToEvent(token, slug, eventId, { estado, motivo }) {
  const data = await api.put(`${base(slug)}/events/${eventId}/response`, { estado, motivo: motivo || null }, { token, errorMessage: 'No se ha podido guardar tu respuesta' })
  return data.event
}

export async function fetchMyPayouts(token, slug, options) {
  const data = await api.get(`${base(slug)}/payouts`, { ...options, token, errorMessage: 'Error al cargar tus pagas' })
  return data.payouts
}

export function downloadMyPayoutPdf(token, slug, payout) {
  const name = payout.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()
  return download(`${base(slug)}/payouts/${payout.id}/pdf`, { token, filename: `mi-paga-${name}.pdf` })
}

export async function fetchMyProfile(token, slug, options) {
  return api.get(`${base(slug)}/profile`, { ...options, token, errorMessage: 'Error al cargar tu ficha' })
}

export async function updateMyAccount(token, payload) {
  const data = await api.patch('/user', payload, { token, errorMessage: 'No se han podido guardar tus datos' })
  return data.user
}

export async function updateMyPassword(token, payload) {
  return api.put('/user/password', payload, { token, errorMessage: 'No se ha podido cambiar la contraseña' })
}
