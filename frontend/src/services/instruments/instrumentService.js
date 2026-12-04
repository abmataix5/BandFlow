import { api } from '../../lib/api'

/** Catálogo global de tipos de instrumento. */
export async function fetchInstruments(token, options) {
  const data = await api.get('/instruments', { ...options, token, errorMessage: 'Error al cargar instrumentos' })
  return data.instruments || []
}
