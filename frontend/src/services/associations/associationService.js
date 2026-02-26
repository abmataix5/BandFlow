const API_URL = import.meta.env.VITE_APP_API_URL || 'http://localhost:8000/api'

function getHeaders(token) {
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  }
}

export async function fetchAssociations(token) {
  const res = await fetch(`${API_URL}/associations`, {
    headers: getHeaders(token),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al cargar asociaciones')
  return data.associations
}

export async function createAssociation(token, { name, slug }) {
  const res = await fetch(`${API_URL}/associations`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify({ name, slug: slug || undefined }),
  })
  const data = await res.json()
  if (!res.ok) {
    const msg = data.message || data.errors?.name?.[0] || data.errors?.slug?.[0] || 'Error al crear'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return data.association
}

export async function fetchMembers(token, associationIdOrSlug) {
  const res = await fetch(`${API_URL}/associations/${associationIdOrSlug}/members`, {
    headers: getHeaders(token),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al cargar miembros')
  return data.members
}

export async function fetchAssociation(token, idOrSlug) {
  const res = await fetch(`${API_URL}/associations/${idOrSlug}`, {
    headers: getHeaders(token),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Asociación no encontrada')
  return data.association
}

export async function createJoinRequest(token, slug) {
  const res = await fetch(`${API_URL}/associations/join-request`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify({ slug: slug.trim().toLowerCase() }),
  })
  const data = await res.json()
  if (!res.ok) {
    const msg = data.message || 'Error al enviar solicitud'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return data
}

export async function fetchJoinRequests(token, associationIdOrSlug, status = 'pending') {
  const url = status === 'all'
    ? `${API_URL}/associations/${associationIdOrSlug}/join-requests?status=all`
    : `${API_URL}/associations/${associationIdOrSlug}/join-requests`
  const res = await fetch(url, { headers: getHeaders(token) })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al cargar solicitudes')
  return data.join_requests
}

export async function acceptJoinRequest(token, associationIdOrSlug, requestId) {
  const res = await fetch(
    `${API_URL}/associations/${associationIdOrSlug}/join-requests/${requestId}/accept`,
    { method: 'POST', headers: getHeaders(token) }
  )
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al aceptar')
  return data
}

export async function rejectJoinRequest(token, associationIdOrSlug, requestId) {
  const res = await fetch(
    `${API_URL}/associations/${associationIdOrSlug}/join-requests/${requestId}/reject`,
    { method: 'POST', headers: getHeaders(token) }
  )
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al rechazar')
  return data
}
