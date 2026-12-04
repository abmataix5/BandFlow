import { api } from '../../lib/api'
import { getStorageUrl } from '../../utils/storageUrl'

const ASSOCIATION_FIELDS = [
  'name', 'slug', 'type', 'description', 'year_born',
  'location', 'address_line_1', 'address_line_2',
  'city', 'state', 'postal_code', 'country',
  'phone', 'email',
  // Página pública de actos
  'public_slug', 'public_events',
]

const EMPTY_SUMMARY = { active: 0, inactive: 0, on_leave: 0 }

// ─── Asociaciones ───────────────────────────────────────────────────────────

export async function fetchAssociations(token, options) {
  const data = await api.get('/associations', { ...options, token, errorMessage: 'Error al cargar asociaciones' })
  return data.associations
}

export async function fetchAssociation(token, idOrSlug) {
  const data = await api.get(`/associations/${idOrSlug}`, { token, errorMessage: 'Asociación no encontrada' })
  return data.association
}

/** Datos públicos de una asociación por slug (sin auth, para enlaces de invitación). */
export async function fetchAssociationPublic(slug) {
  try {
    const { association } = await api.get(`/associations/public/${encodeURIComponent(slug)}`)
    return association ? { ...association, logo_url: getStorageUrl(association.logo) } : null
  } catch {
    return null
  }
}

export async function createAssociation(token, { name, slug, location, phone, email, logo }) {
  const formData = new FormData()
  formData.append('name', name)
  if (slug) formData.append('slug', slug)
  if (location) formData.append('location', location)
  if (phone) formData.append('phone', phone)
  if (email) formData.append('email', email)
  if (logo instanceof File) formData.append('logo', logo)

  const data = await api.post('/associations', formData, { token, errorMessage: 'Error al crear' })
  return data.association
}

export async function updateAssociation(token, idOrSlug, fields) {
  // multipart + _method=PUT: PHP solo lee ficheros en peticiones POST.
  const formData = new FormData()
  formData.append('_method', 'PUT')
  ASSOCIATION_FIELDS.forEach((key) => {
    if (fields[key] !== undefined) formData.append(key, fields[key] ?? '')
  })
  if (fields.logo instanceof File) formData.append('logo', fields.logo)

  const data = await api.post(`/associations/${idOrSlug}`, formData, { token, errorMessage: 'Error al actualizar' })
  return data.association
}

// ─── Miembros ───────────────────────────────────────────────────────────────

export async function fetchMembers(token, associationIdOrSlug, params = {}, options) {
  const { per_page, page, name, instrument_id, tenure, status, sort } = params
  const data = await api.get(`/associations/${associationIdOrSlug}/members`, {
    ...options,
    token,
    params: { per_page, page, name, instrument_id, tenure, status, sort },
    errorMessage: 'Error al cargar miembros',
  })
  return {
    summary: data.summary || EMPTY_SUMMARY,
    members: data.members || [],
    instruments: data.instruments || [],
    pagination: data.pagination || null,
  }
}

export async function createMember(token, associationIdOrSlug, member) {
  const payload = {
    name: member.name?.trim(),
    email: member.email?.trim().toLowerCase(),
    phone: member.phone?.trim() || undefined,
    role: member.role || undefined,
    status: member.status || undefined,
    stage_name: member.stage_name?.trim() || undefined,
    level: member.level || undefined,
    payment_percentage: member.payment_percentage ?? 100,
    membership_since: member.membership_since || undefined,
    leave_until: member.leave_until || undefined,
    instruments: member.instruments?.map((i) => ({ id: i.id, is_primary: i.is_primary })) || undefined,
  }
  const data = await api.post(`/associations/${associationIdOrSlug}/members`, payload, {
    token,
    errorMessage: 'Error al crear miembro',
  })
  return data.member
}

export async function updateMember(token, associationIdOrSlug, memberId, payload) {
  const data = await api.patch(`/associations/${associationIdOrSlug}/members/${memberId}`, payload, {
    token,
    errorMessage: 'Error al actualizar',
  })
  return data.member
}

export async function deleteMember(token, associationIdOrSlug, memberId) {
  await api.delete(`/associations/${associationIdOrSlug}/members/${memberId}`, {
    token,
    errorMessage: 'Error al eliminar',
  })
}

// ─── Solicitudes de entrada ─────────────────────────────────────────────────

export function createJoinRequest(token, slug) {
  return api.post(
    '/associations/join-request',
    { slug: slug.trim().toLowerCase() },
    { token, errorMessage: 'Error al enviar solicitud' },
  )
}

/** Avisos abiertos para la dirección (p. ej. músicos que no pueden ir a un acto). */
export async function fetchNotices(token, associationIdOrSlug, options) {
  const data = await api.get(`/associations/${associationIdOrSlug}/notices`, { ...options, token, errorMessage: 'Error al cargar avisos' })
  return data.notices || []
}

export async function resolveNotice(token, associationIdOrSlug, noticeId) {
  const data = await api.post(`/associations/${associationIdOrSlug}/notices/${noticeId}/resolve`, {}, { token, errorMessage: 'No se ha podido marcar el aviso' })
  return data.notice
}

export async function fetchJoinRequests(token, associationIdOrSlug, status = 'pending', options) {
  const data = await api.get(`/associations/${associationIdOrSlug}/join-requests`, {
    ...options,
    token,
    params: { status: status === 'all' ? 'all' : undefined },
    errorMessage: 'Error al cargar solicitudes',
  })
  return data.join_requests
}

export function acceptJoinRequest(token, associationIdOrSlug, requestId) {
  return api.post(`/associations/${associationIdOrSlug}/join-requests/${requestId}/accept`, undefined, {
    token,
    errorMessage: 'Error al aceptar',
  })
}

export function rejectJoinRequest(token, associationIdOrSlug, requestId) {
  return api.post(`/associations/${associationIdOrSlug}/join-requests/${requestId}/reject`, undefined, {
    token,
    errorMessage: 'Error al rechazar',
  })
}
