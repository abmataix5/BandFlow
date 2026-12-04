import { api } from '../../lib/api'

/** Agenda pública de una banda (sin sesión). */
export async function fetchPublicAgenda(slug, scope = 'proximos', options) {
  return api.get(`/public/${encodeURIComponent(slug)}`, { ...options, params: { scope }, errorMessage: 'Agenda no encontrada' })
}
