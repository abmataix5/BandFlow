const API_URL = import.meta.env.VITE_APP_API_URL || 'http://localhost:8000/api'
const API_BASE = API_URL.replace(/\/api\/?$/, '')

/**
 * Convierte una ruta de storage (ej: /storage/associations/logos/xxx.jpg)
 * en URL absoluta usando el host de la API.
 */
export function getStorageUrl(path) {
  if (!path) return null
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path
  }
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${API_BASE}${normalized}`
}
