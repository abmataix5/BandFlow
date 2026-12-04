import { api, download } from '../../lib/api'

const base = (slug) => `/associations/${slug}`

export async function fetchSocios(token, slug, { estado, q } = {}, options) {
  return api.get(`${base(slug)}/socios`, { ...options, token, params: { estado, q }, errorMessage: 'Error al cargar los socios' })
}

export async function saveSocio(token, slug, socio, payload) {
  const data = socio
    ? await api.patch(`${base(slug)}/socios/${socio.id}`, payload, { token, errorMessage: 'Error al guardar el socio' })
    : await api.post(`${base(slug)}/socios`, payload, { token, errorMessage: 'Error al crear el socio' })
  return data.socio
}

export async function deleteSocio(token, slug, id) {
  await api.delete(`${base(slug)}/socios/${id}`, { token, errorMessage: 'Error al eliminar el socio' })
}

export async function saveSepaSettings(token, slug, payload) {
  const data = await api.put(`${base(slug)}/sepa`, payload, { token, errorMessage: 'Error al guardar los datos SEPA' })
  return data.sepa
}

export async function fetchRemesas(token, slug, options) {
  return api.get(`${base(slug)}/remesas`, { ...options, token, errorMessage: 'Error al cargar las remesas' })
}

export async function previewRemesa(token, slug, payload, options) {
  const data = await api.post(`${base(slug)}/remesas/preview`, payload, { ...options, token, errorMessage: 'Error al preparar la remesa' })
  return data.preview
}

export async function createRemesa(token, slug, payload) {
  const data = await api.post(`${base(slug)}/remesas`, payload, { token, errorMessage: 'Error al crear la remesa' })
  return data.remesa
}

export async function fetchRemesa(token, slug, id, options) {
  const data = await api.get(`${base(slug)}/remesas/${id}`, { ...options, token, errorMessage: 'Remesa no encontrada' })
  return data.remesa
}

export async function collectRemesa(token, slug, id) {
  const data = await api.post(`${base(slug)}/remesas/${id}/collect`, {}, { token, errorMessage: 'Error al marcar la remesa como cobrada' })
  return data.remesa
}

export async function updateReceipt(token, slug, remesaId, receiptId, payload) {
  const data = await api.patch(`${base(slug)}/remesas/${remesaId}/recibos/${receiptId}`, payload, { token, errorMessage: 'Error al actualizar el recibo' })
  return data.remesa
}

export async function deleteRemesa(token, slug, id) {
  await api.delete(`${base(slug)}/remesas/${id}`, { token, errorMessage: 'Error al eliminar la remesa' })
}

export function downloadRemesaXml(token, slug, remesa) {
  return download(`${base(slug)}/remesas/${remesa.id}/xml`, {
    token,
    filename: `remesa-${remesa.fecha_cobro}.xml`,
    errorMessage: 'No se ha podido generar el fichero',
  })
}
