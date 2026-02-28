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

export async function createAssociation(token, { name, slug, location, phone, email, logo }) {
  const formData = new FormData()
  formData.append('name', name)
  if (slug) formData.append('slug', slug)
  if (location) formData.append('location', location)
  if (phone) formData.append('phone', phone)
  if (email) formData.append('email', email)
  if (logo instanceof File) formData.append('logo', logo)

  const res = await fetch(`${API_URL}/associations`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  })
  const data = await res.json()
  if (!res.ok) {
    const msg = data.message || data.errors?.name?.[0] || data.errors?.slug?.[0] || 'Error al crear'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return data.association
}

export async function createMember(token, associationIdOrSlug, data) {
  const payload = {
    name: data.name?.trim(),
    email: data.email?.trim().toLowerCase(),
    phone: data.phone?.trim() || undefined,
    role: data.role || undefined,
    status: data.status || undefined,
    stage_name: data.stage_name?.trim() || undefined,
    level: data.level || undefined,
    payment_percentage: data.payment_percentage ?? 100,
    membership_since: data.membership_since || undefined,
    leave_until: data.leave_until || undefined,
    instruments: data.instruments?.map((i) => ({ id: i.id, is_primary: i.is_primary })) || undefined,
  }
  const res = await fetch(`${API_URL}/associations/${associationIdOrSlug}/members`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  })
  const json = await res.json()
  if (!res.ok) {
    const msg = json.message || json.errors?.email?.[0] || json.errors?.name?.[0] || 'Error al crear miembro'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return json.member
}

export async function fetchMembers(token, associationIdOrSlug, params = {}) {
  const search = new URLSearchParams()
  if (params.per_page) search.set('per_page', params.per_page)
  if (params.page) search.set('page', params.page)
  if (params.name) search.set('name', params.name)
  if (params.instrument_id) search.set('instrument_id', params.instrument_id)
  if (params.tenure) search.set('tenure', params.tenure)
  const qs = search.toString()
  const url = `${API_URL}/associations/${associationIdOrSlug}/members${qs ? `?${qs}` : ''}`
  const res = await fetch(url, { headers: getHeaders(token) })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al cargar miembros')
  return {
    summary: data.summary || { active: 0, inactive: 0, on_leave: 0 },
    members: data.members || [],
    pagination: data.pagination || null,
  }
}

export async function fetchAssociation(token, idOrSlug) {
  const res = await fetch(`${API_URL}/associations/${idOrSlug}`, {
    headers: getHeaders(token),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Asociación no encontrada')
  return data.association
}

/** Datos públicos de una asociación por slug (sin auth, para enlaces de invitación). */
export async function fetchAssociationPublic(slug) {
  const res = await fetch(`${API_URL}/associations/public/${encodeURIComponent(slug)}`, {
    headers: { Accept: 'application/json' },
  })
  const data = await res.json()
  if (!res.ok) return null
  const assoc = data.association
  if (assoc?.logo) {
    const base = API_URL.replace(/\/api\/?$/, '')
    assoc.logo_url = `${base}${assoc.logo}`
  }
  return assoc
}

const ASSOCIATION_FIELDS = [
  'name', 'slug', 'type', 'description', 'year_born',
  'location', 'address_line_1', 'address_line_2',
  'city', 'state', 'postal_code', 'country',
  'phone', 'email',
]

export async function updateAssociation(token, idOrSlug, fields) {
  const formData = new FormData()
  formData.append('_method', 'PUT')
  ASSOCIATION_FIELDS.forEach((key) => {
    if (fields[key] !== undefined) formData.append(key, fields[key] ?? '')
  })
  if (fields.logo instanceof File) formData.append('logo', fields.logo)

  const res = await fetch(`${API_URL}/associations/${idOrSlug}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  })
  const data = await res.json()
  if (!res.ok) {
    const msg = data.message || data.errors?.name?.[0] || data.errors?.slug?.[0] || 'Error al actualizar'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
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

export async function updateMember(token, associationIdOrSlug, memberId, data) {
  const res = await fetch(`${API_URL}/associations/${associationIdOrSlug}/members/${memberId}`, {
    method: 'PATCH',
    headers: getHeaders(token),
    body: JSON.stringify(data),
  })
  const json = await res.json()
  if (!res.ok) {
    if (json.errors) {
      const firstError = Object.values(json.errors).flat()[0]
      throw new Error(firstError || json.message || 'Error al actualizar')
    }
    const msg = json.message || 'Error al actualizar'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return json.member
}

export async function deleteMember(token, associationIdOrSlug, memberId) {
  const res = await fetch(`${API_URL}/associations/${associationIdOrSlug}/members/${memberId}`, {
    method: 'DELETE',
    headers: getHeaders(token),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al eliminar')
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
