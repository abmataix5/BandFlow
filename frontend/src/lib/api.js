/**
 * Cliente HTTP de la API de FlowBand.
 *
 * Centraliza la URL base, las cabeceras, la serialización (JSON o FormData),
 * la lectura de errores de Laravel y la detección de sesiones caducadas, para
 * que los servicios solo describan qué endpoint llaman.
 */

const API_URL = (import.meta.env.VITE_APP_API_URL || 'http://localhost:8000/api').replace(/\/+$/, '')

/** Host de la API sin el sufijo /api (para servir /storage). */
export const API_BASE = API_URL.replace(/\/api$/, '')

export class ApiError extends Error {
  constructor(message, { status = 0, errors = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    /** Errores de validación de Laravel: { campo: [mensajes] } */
    this.errors = errors
  }
}

let unauthorizedHandler = null

/**
 * Registra qué hacer cuando la API responde 401 a una petición autenticada
 * (token caducado o revocado). Devuelve la función para desregistrarlo.
 */
export function onUnauthorized(handler) {
  unauthorizedHandler = handler
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null
  }
}

function buildUrl(path, params) {
  const url = `${API_URL}${path.startsWith('/') ? path : `/${path}`}`
  if (!params) return url

  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    search.set(key, Array.isArray(value) ? value.join(',') : value)
  })
  const query = search.toString()
  return query ? `${url}?${query}` : url
}

function firstValidationError(errors) {
  if (!errors || typeof errors !== 'object') return null
  const first = Object.values(errors).flat()[0]
  return typeof first === 'string' ? first : null
}

/**
 * @param {string} path  Ruta relativa a la API, p. ej. `/associations`.
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {string} [options.token]   Token Bearer del usuario.
 * @param {object|FormData} [options.body]
 * @param {object} [options.params]  Query string (se omiten los valores vacíos).
 * @param {AbortSignal} [options.signal]
 * @param {string} [options.errorMessage]  Mensaje si la API no devuelve ninguno.
 * @returns {Promise<any>} JSON de la respuesta.
 * @throws {ApiError}
 */
export async function request(path, { method = 'GET', token, body, params, signal, errorMessage } = {}) {
  const headers = { Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`

  let payload
  if (body instanceof FormData) {
    payload = body // el navegador añade el Content-Type con su boundary
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(buildUrl(path, params), { method, headers, body: payload, signal })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError('No se ha podido conectar con el servidor. Revisa tu conexión.')
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && token) unauthorizedHandler?.()

    throw new ApiError(
      firstValidationError(data?.errors) || data?.message || errorMessage || 'Ha ocurrido un error inesperado.',
      { status: response.status, errors: data?.errors ?? null },
    )
  }

  return data
}

/**
 * Descarga un archivo de la API (p. ej. un PDF) y lo guarda en el equipo.
 * @param {string} path
 * @param {{ token?: string, filename: string, errorMessage?: string }} options
 */
export async function download(path, { token, filename, errorMessage } = {}) {
  const headers = { Accept: 'application/pdf, application/octet-stream, application/json' }
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(buildUrl(path), { headers })
  } catch {
    throw new ApiError('No se ha podido conectar con el servidor. Revisa tu conexión.')
  }

  if (!response.ok) {
    if (response.status === 401 && token) unauthorizedHandler?.()
    const data = await response.json().catch(() => null)
    throw new ApiError(data?.message || errorMessage || 'No se ha podido descargar el archivo.', { status: response.status })
  }

  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const api = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
}

/**
 * Abre un archivo protegido de la API (p. ej. una partitura) en una pestaña
 * nueva. La pestaña se abre antes de la descarga para que el navegador no la
 * bloquee como ventana emergente.
 * @param {string} path
 * @param {{ token?: string, errorMessage?: string }} options
 */
export async function openFile(path, { token, errorMessage } = {}) {
  const win = window.open('', '_blank')
  const headers = { Accept: 'application/pdf, image/*, application/octet-stream, application/json' }
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(buildUrl(path), { headers })
  } catch {
    win?.close()
    throw new ApiError('No se ha podido conectar con el servidor. Revisa tu conexión.')
  }

  if (!response.ok) {
    win?.close()
    if (response.status === 401 && token) unauthorizedHandler?.()
    const data = await response.json().catch(() => null)
    throw new ApiError(data?.message || errorMessage || 'No se ha podido abrir el archivo.', { status: response.status })
  }

  const url = URL.createObjectURL(await response.blob())
  if (win) win.location.href = url
  else window.location.assign(url)
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
