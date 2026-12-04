import { api } from '../../lib/api'

const base = (slug) => `/associations/${slug}/inventory`

function fileForm(file, type) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('type', type)
  return formData
}

// ─── Instrumentos ───────────────────────────────────────────────────────────

export async function fetchInventoryInstruments(token, slug, params = {}, options) {
  const { page, per_page, search, instrument_type_id } = params
  const data = await api.get(`${base(slug)}/instruments`, {
    ...options,
    token,
    params: { page, per_page, search, instrument_type_id },
    errorMessage: 'Error al cargar instrumentos',
  })
  return {
    instruments: data.instruments || [],
    pagination: data.pagination || null,
    typeCounts: data.type_counts || {},
  }
}

export async function createInventoryInstrument(token, slug, payload) {
  const data = await api.post(`${base(slug)}/instruments`, payload, { token, errorMessage: 'Error al crear instrumento' })
  return data.instrument
}

export async function updateInventoryInstrument(token, slug, id, payload) {
  const data = await api.patch(`${base(slug)}/instruments/${id}`, payload, {
    token,
    errorMessage: 'Error al actualizar instrumento',
  })
  return data.instrument
}

export async function deleteInventoryInstrument(token, slug, id) {
  await api.delete(`${base(slug)}/instruments/${id}`, { token, errorMessage: 'Error al eliminar instrumento' })
}

export async function uploadInventoryInstrumentFile(token, slug, instrumentId, file, type) {
  const data = await api.post(`${base(slug)}/instruments/${instrumentId}/files`, fileForm(file, type), {
    token,
    errorMessage: 'Error al subir archivo',
  })
  return data.file
}

export async function deleteInventoryInstrumentFile(token, slug, instrumentId, fileId) {
  await api.delete(`${base(slug)}/instruments/${instrumentId}/files/${fileId}`, {
    token,
    errorMessage: 'Error al eliminar archivo',
  })
}

// ─── Categorías ─────────────────────────────────────────────────────────────

export async function fetchInventoryCategories(token, slug, options) {
  const data = await api.get(`${base(slug)}/categories`, { ...options, token, errorMessage: 'Error al cargar categorías' })
  return data.categories || []
}

export async function createInventoryCategory(token, slug, payload) {
  const data = await api.post(`${base(slug)}/categories`, payload, { token, errorMessage: 'Error al crear categoría' })
  return data.category
}

export async function updateInventoryCategory(token, slug, id, payload) {
  const data = await api.patch(`${base(slug)}/categories/${id}`, payload, {
    token,
    errorMessage: 'Error al actualizar categoría',
  })
  return data.category
}

export async function deleteInventoryCategory(token, slug, id) {
  await api.delete(`${base(slug)}/categories/${id}`, { token, errorMessage: 'Error al eliminar categoría' })
}

// ─── Ítems ──────────────────────────────────────────────────────────────────

export async function fetchInventoryItems(token, slug, categoryId, params = {}, options) {
  const { page, per_page, search } = params
  const data = await api.get(`${base(slug)}/categories/${categoryId}/items`, {
    ...options,
    token,
    params: { page, per_page, search },
    errorMessage: 'Error al cargar ítems',
  })
  return { items: data.items || [], pagination: data.pagination || null }
}

export async function createInventoryItem(token, slug, categoryId, payload) {
  const data = await api.post(`${base(slug)}/categories/${categoryId}/items`, payload, {
    token,
    errorMessage: 'Error al crear ítem',
  })
  return data.item
}

export async function updateInventoryItem(token, slug, itemId, payload) {
  const data = await api.patch(`${base(slug)}/items/${itemId}`, payload, { token, errorMessage: 'Error al actualizar ítem' })
  return data.item
}

export async function deleteInventoryItem(token, slug, itemId) {
  await api.delete(`${base(slug)}/items/${itemId}`, { token, errorMessage: 'Error al eliminar ítem' })
}

export async function uploadInventoryItemFile(token, slug, itemId, file, type) {
  const data = await api.post(`${base(slug)}/items/${itemId}/files`, fileForm(file, type), {
    token,
    errorMessage: 'Error al subir archivo',
  })
  return data.file
}

export async function deleteInventoryItemFile(token, slug, itemId, fileId) {
  await api.delete(`${base(slug)}/items/${itemId}/files/${fileId}`, { token, errorMessage: 'Error al eliminar archivo' })
}
