const API_URL = import.meta.env.VITE_APP_API_URL || 'http://localhost:8000/api'

function getHeaders(token) {
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  }
}

export async function fetchEvents(token, associationIdOrSlug, params = {}) {
  const search = new URLSearchParams()
  if (params.per_page) search.set('per_page', params.per_page)
  if (params.page) search.set('page', params.page)
  if (params.from) search.set('from', params.from)
  if (params.to) search.set('to', params.to)
  if (params.filter) search.set('filter', params.filter)
  if (params.tipo) search.set('tipo', params.tipo)
  if (params.tipos) search.set('tipos', Array.isArray(params.tipos) ? params.tipos.join(',') : params.tipos)
  if (params.sort) search.set('sort', params.sort)
  const qs = search.toString()
  const url = `${API_URL}/associations/${associationIdOrSlug}/events${qs ? `?${qs}` : ''}`
  const res = await fetch(url, { headers: getHeaders(token) })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al cargar eventos')
  return {
    events: data.events || [],
    pagination: data.pagination || null,
  }
}

export async function fetchEvent(token, associationIdOrSlug, eventId) {
  const res = await fetch(
    `${API_URL}/associations/${associationIdOrSlug}/events/${eventId}`,
    { headers: getHeaders(token) }
  )
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Evento no encontrado')
  return data.event
}

export async function createEvent(token, associationIdOrSlug, payload) {
  const res = await fetch(`${API_URL}/associations/${associationIdOrSlug}/events`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) {
    const msg = data.message || Object.values(data.errors || {}).flat()[0] || 'Error al crear evento'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return data.event
}

export async function updateEvent(token, associationIdOrSlug, eventId, payload) {
  const res = await fetch(
    `${API_URL}/associations/${associationIdOrSlug}/events/${eventId}`,
    {
      method: 'PATCH',
      headers: getHeaders(token),
      body: JSON.stringify(payload),
    }
  )
  const data = await res.json()
  if (!res.ok) {
    const msg = data.message || Object.values(data.errors || {}).flat()[0] || 'Error al actualizar'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return data.event
}

export async function deleteEvent(token, associationIdOrSlug, eventId) {
  const res = await fetch(
    `${API_URL}/associations/${associationIdOrSlug}/events/${eventId}`,
    { method: 'DELETE', headers: getHeaders(token) }
  )
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al eliminar')
}

export async function updateAttendance(token, associationIdOrSlug, eventId, members) {
  const res = await fetch(
    `${API_URL}/associations/${associationIdOrSlug}/events/${eventId}/attendance`,
    {
      method: 'PATCH',
      headers: getHeaders(token),
      body: JSON.stringify({ members }),
    }
  )
  const data = await res.json()
  if (!res.ok) {
    const msg = data.message || Object.values(data.errors || {}).flat()[0] || 'Error al actualizar asistencia'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return data.event
}
