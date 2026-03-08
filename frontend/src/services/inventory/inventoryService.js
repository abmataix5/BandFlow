const API_URL = import.meta.env.VITE_APP_API_URL || 'http://localhost:8000/api'

function getHeaders(token) {
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  }
}

function getAuthHeaders(token) {
  return {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  }
}

function throwError(data, fallback) {
  const msg = data.message || Object.values(data.errors || {}).flat()[0] || fallback
  throw new Error(typeof msg === 'string' ? msg : msg[0])
}

// ─── Instruments ────────────────────────────────────────────────────────────

export async function fetchInventoryInstruments(token, slug, params = {}) {
  const search = new URLSearchParams()
  if (params.page) search.set('page', params.page)
  if (params.per_page) search.set('per_page', params.per_page)
  if (params.search) search.set('search', params.search)
  if (params.instrument_type_id) search.set('instrument_type_id', params.instrument_type_id)
  const qs = search.toString()
  const url = `${API_URL}/associations/${slug}/inventory/instruments${qs ? `?${qs}` : ''}`
  const res = await fetch(url, { headers: getHeaders(token) })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al cargar instrumentos')
  return { instruments: data.instruments || [], pagination: data.pagination || null, typeCounts: data.type_counts || {} }
}

export async function createInventoryInstrument(token, slug, payload) {
  const res = await fetch(`${API_URL}/associations/${slug}/inventory/instruments`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) throwError(data, 'Error al crear instrumento')
  return data.instrument
}

export async function updateInventoryInstrument(token, slug, id, payload) {
  const res = await fetch(`${API_URL}/associations/${slug}/inventory/instruments/${id}`, {
    method: 'PATCH',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) throwError(data, 'Error al actualizar instrumento')
  return data.instrument
}

export async function deleteInventoryInstrument(token, slug, id) {
  const res = await fetch(`${API_URL}/associations/${slug}/inventory/instruments/${id}`, {
    method: 'DELETE',
    headers: getHeaders(token),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al eliminar instrumento')
}

export async function uploadInventoryInstrumentFile(token, slug, instrumentId, file, type) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('type', type)
  const res = await fetch(
    `${API_URL}/associations/${slug}/inventory/instruments/${instrumentId}/files`,
    { method: 'POST', headers: getAuthHeaders(token), body: formData }
  )
  const data = await res.json()
  if (!res.ok) throwError(data, 'Error al subir archivo')
  return data.file
}

export async function deleteInventoryInstrumentFile(token, slug, instrumentId, fileId) {
  const res = await fetch(
    `${API_URL}/associations/${slug}/inventory/instruments/${instrumentId}/files/${fileId}`,
    { method: 'DELETE', headers: getHeaders(token) }
  )
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al eliminar archivo')
}

// ─── Categories ─────────────────────────────────────────────────────────────

export async function fetchInventoryCategories(token, slug) {
  const res = await fetch(`${API_URL}/associations/${slug}/inventory/categories`, {
    headers: getHeaders(token),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al cargar categorías')
  return data.categories || []
}

export async function createInventoryCategory(token, slug, payload) {
  const res = await fetch(`${API_URL}/associations/${slug}/inventory/categories`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) throwError(data, 'Error al crear categoría')
  return data.category
}

export async function updateInventoryCategory(token, slug, id, payload) {
  const res = await fetch(`${API_URL}/associations/${slug}/inventory/categories/${id}`, {
    method: 'PATCH',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) throwError(data, 'Error al actualizar categoría')
  return data.category
}

export async function deleteInventoryCategory(token, slug, id) {
  const res = await fetch(`${API_URL}/associations/${slug}/inventory/categories/${id}`, {
    method: 'DELETE',
    headers: getHeaders(token),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al eliminar categoría')
}

// ─── Items ───────────────────────────────────────────────────────────────────

export async function fetchInventoryItems(token, slug, categoryId, params = {}) {
  const search = new URLSearchParams()
  if (params.page) search.set('page', params.page)
  if (params.per_page) search.set('per_page', params.per_page)
  if (params.search) search.set('search', params.search)
  const qs = search.toString()
  const url = `${API_URL}/associations/${slug}/inventory/categories/${categoryId}/items${qs ? `?${qs}` : ''}`
  const res = await fetch(url, { headers: getHeaders(token) })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al cargar ítems')
  return { items: data.items || [], pagination: data.pagination || null }
}

export async function createInventoryItem(token, slug, categoryId, payload) {
  const res = await fetch(`${API_URL}/associations/${slug}/inventory/categories/${categoryId}/items`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) throwError(data, 'Error al crear ítem')
  return data.item
}

export async function updateInventoryItem(token, slug, itemId, payload) {
  const res = await fetch(`${API_URL}/associations/${slug}/inventory/items/${itemId}`, {
    method: 'PATCH',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) throwError(data, 'Error al actualizar ítem')
  return data.item
}

export async function deleteInventoryItem(token, slug, itemId) {
  const res = await fetch(`${API_URL}/associations/${slug}/inventory/items/${itemId}`, {
    method: 'DELETE',
    headers: getHeaders(token),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al eliminar ítem')
}

export async function uploadInventoryItemFile(token, slug, itemId, file, type) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('type', type)
  const res = await fetch(
    `${API_URL}/associations/${slug}/inventory/items/${itemId}/files`,
    { method: 'POST', headers: getAuthHeaders(token), body: formData }
  )
  const data = await res.json()
  if (!res.ok) throwError(data, 'Error al subir archivo')
  return data.file
}

export async function deleteInventoryItemFile(token, slug, itemId, fileId) {
  const res = await fetch(
    `${API_URL}/associations/${slug}/inventory/items/${itemId}/files/${fileId}`,
    { method: 'DELETE', headers: getHeaders(token) }
  )
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al eliminar archivo')
}
