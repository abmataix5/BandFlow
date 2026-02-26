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

export async function fetchAssociation(token, idOrSlug) {
  const res = await fetch(`${API_URL}/associations/${idOrSlug}`, {
    headers: getHeaders(token),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Asociación no encontrada')
  return data.association
}

export async function joinAssociation(token, code) {
  const res = await fetch(`${API_URL}/associations/join`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify({ code: code.trim().toUpperCase() }),
  })
  const data = await res.json()
  if (!res.ok) {
    const msg = data.message || 'Error al unirse'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return data.association
}
