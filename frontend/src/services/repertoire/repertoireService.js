import { api, download, openFile } from '../../lib/api'

const base = (slug) => `/associations/${slug}/repertoire`

// ─── Obras ──────────────────────────────────────────────────────────────────

export async function fetchWorks(token, slug, { q, genero } = {}, options) {
  const data = await api.get(`${base(slug)}/works`, { ...options, token, params: { q, genero }, errorMessage: 'Error al cargar las obras' })
  return { works: data.works || [], generos: data.generos || [] }
}

export async function createWork(token, slug, payload) {
  const data = await api.post(`${base(slug)}/works`, payload, { token, errorMessage: 'Error al crear la obra' })
  return data.work
}

export async function updateWork(token, slug, workId, payload) {
  const data = await api.patch(`${base(slug)}/works/${workId}`, payload, { token, errorMessage: 'Error al guardar la obra' })
  return data.work
}

export async function deleteWork(token, slug, workId) {
  await api.delete(`${base(slug)}/works/${workId}`, { token, errorMessage: 'Error al eliminar la obra' })
}

// ─── Particellas ────────────────────────────────────────────────────────────

export async function uploadPart(token, slug, workId, { file, nombre, instrumentId }) {
  const form = new FormData()
  form.append('file', file)
  form.append('nombre', nombre)
  if (instrumentId) form.append('instrument_id', instrumentId)
  const data = await api.post(`${base(slug)}/works/${workId}/parts`, form, { token, errorMessage: `Error al subir ${file.name}` })
  return data.work
}

export async function deletePart(token, slug, partId) {
  await api.delete(`${base(slug)}/parts/${partId}`, { token, errorMessage: 'Error al eliminar la particella' })
}

export function viewPart(token, slug, partId) {
  return openFile(`${base(slug)}/parts/${partId}/file`, { token, errorMessage: 'No se ha podido abrir la partitura' })
}

export function downloadPart(token, slug, part, workTitle) {
  const ext = part.original_name?.split('.').pop() || 'pdf'
  return download(`${base(slug)}/parts/${part.id}/file?download=1`, {
    token,
    filename: `${workTitle} - ${part.nombre}.${ext}`,
    errorMessage: 'No se ha podido descargar la partitura',
  })
}

// ─── Repertorios ────────────────────────────────────────────────────────────

export async function fetchRepertoires(token, slug, options) {
  const data = await api.get(`${base(slug)}/repertoires`, { ...options, token, errorMessage: 'Error al cargar los repertorios' })
  return data.repertoires || []
}

export async function fetchRepertoire(token, slug, id, options) {
  const data = await api.get(`${base(slug)}/repertoires/${id}`, { ...options, token, errorMessage: 'Repertorio no encontrado' })
  return data.repertoire
}

export async function createRepertoire(token, slug, payload) {
  const data = await api.post(`${base(slug)}/repertoires`, payload, { token, errorMessage: 'Error al crear el repertorio' })
  return data.repertoire
}

export async function updateRepertoire(token, slug, id, payload) {
  const data = await api.patch(`${base(slug)}/repertoires/${id}`, payload, { token, errorMessage: 'Error al guardar el repertorio' })
  return data.repertoire
}

export async function deleteRepertoire(token, slug, id) {
  await api.delete(`${base(slug)}/repertoires/${id}`, { token, errorMessage: 'Error al eliminar el repertorio' })
}

export function downloadSgae(token, slug, repertoire) {
  return download(`${base(slug)}/repertoires/${repertoire.id}/sgae`, {
    token,
    filename: `SGAE - ${repertoire.nombre}.pdf`,
    errorMessage: 'No se ha podido generar el informe',
  })
}

/** "4:05" a partir de segundos; "1 h 12 min" para duraciones largas. */
export function formatDuration(seconds, { long = false } = {}) {
  if (!seconds) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (long) return h ? `${h} h ${m} min` : `${m} min`
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s).padStart(2, '0')}`
}

/** "4:05" → 245 segundos. Admite también minutos sueltos ("4"). */
export function parseDuration(text) {
  const value = String(text ?? '').trim()
  if (!value) return null
  const parts = value.split(':').map((p) => Number(p))
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return undefined
  const seconds = parts.length === 1 ? parts[0] * 60 : parts.reduce((acc, n) => acc * 60 + n, 0)
  return seconds > 0 ? Math.round(seconds) : undefined
}
