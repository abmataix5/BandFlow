import { api, download } from '../../lib/api'

const base = (slug) => `/associations/${slug}/contracting`

export async function fetchClients(token, slug, options) {
  const data = await api.get(`${base(slug)}/clients`, { ...options, token, errorMessage: 'Error al cargar los clientes' })
  return { clients: data.clients || [], tipos: data.tipos || [] }
}

export async function fetchClient(token, slug, id, options) {
  const data = await api.get(`${base(slug)}/clients/${id}`, { ...options, token, errorMessage: 'Cliente no encontrado' })
  return data.client
}

export async function saveClient(token, slug, client, payload) {
  const data = client
    ? await api.patch(`${base(slug)}/clients/${client.id}`, payload, { token, errorMessage: 'Error al guardar el cliente' })
    : await api.post(`${base(slug)}/clients`, payload, { token, errorMessage: 'Error al crear el cliente' })
  return data.client
}

export async function deleteClient(token, slug, id) {
  await api.delete(`${base(slug)}/clients/${id}`, { token, errorMessage: 'Error al eliminar el cliente' })
}

export async function fetchQuotes(token, slug, { estado, year } = {}, options) {
  const data = await api.get(`${base(slug)}/quotes`, { ...options, token, params: { estado, year }, errorMessage: 'Error al cargar los presupuestos' })
  return { quotes: data.quotes || [], resumen: data.resumen }
}

export async function fetchQuote(token, slug, id, options) {
  const data = await api.get(`${base(slug)}/quotes/${id}`, { ...options, token, errorMessage: 'Presupuesto no encontrado' })
  return data.quote
}

export async function fetchQuoteDefaults(token, slug, options) {
  return api.get(`${base(slug)}/quotes/defaults`, { ...options, token })
}

export async function saveQuote(token, slug, id, payload) {
  const data = id
    ? await api.patch(`${base(slug)}/quotes/${id}`, payload, { token, errorMessage: 'Error al guardar el presupuesto' })
    : await api.post(`${base(slug)}/quotes`, payload, { token, errorMessage: 'Error al crear el presupuesto' })
  return data.quote
}

export async function deleteQuote(token, slug, id) {
  await api.delete(`${base(slug)}/quotes/${id}`, { token, errorMessage: 'Error al eliminar el presupuesto' })
}

export async function setQuoteStatus(token, slug, id, estado) {
  const data = await api.post(`${base(slug)}/quotes/${id}/status`, { estado }, { token, errorMessage: 'Error al cambiar el estado' })
  return data.quote
}

export async function convertQuote(token, slug, id) {
  return api.post(`${base(slug)}/quotes/${id}/convert`, {}, { token, errorMessage: 'No se ha podido crear el acto' })
}

export function downloadQuotePdf(token, slug, quote, modo = 'presupuesto') {
  return download(`${base(slug)}/quotes/${quote.id}/pdf?modo=${modo}`, {
    token,
    filename: `${modo === 'contrato' ? 'Contrato' : 'Presupuesto'} ${quote.numero} - ${quote.titulo}.pdf`,
    errorMessage: 'No se ha podido generar el PDF',
  })
}
