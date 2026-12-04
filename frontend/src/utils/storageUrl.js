import { API_BASE } from '../lib/api'

/**
 * Convierte una ruta de storage (ej: /storage/associations/logos/xxx.jpg)
 * en URL absoluta usando el host de la API.
 */
export function getStorageUrl(path) {
  if (!path) return null
  if (/^https?:\/\//.test(path)) return path
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`
}
