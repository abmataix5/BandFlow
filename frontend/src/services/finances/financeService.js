import { api, download } from '../../lib/api'

const base = (slug) => `/associations/${slug}`

export async function fetchFinanceSummary(token, slug, { year } = {}, options) {
  const data = await api.get(`${base(slug)}/finances/summary`, {
    ...options,
    token,
    params: { year },
    errorMessage: 'Error al cargar el resumen de cobros',
  })
  return data.summary
}

export async function fetchPayouts(token, slug, options) {
  const data = await api.get(`${base(slug)}/payouts`, { ...options, token, errorMessage: 'Error al cargar las pagas' })
  return data.payouts || []
}

export async function fetchPayoutAvailableEvents(token, slug, { payoutId } = {}, options) {
  const data = await api.get(`${base(slug)}/payouts/available-events`, {
    ...options,
    token,
    params: { payout: payoutId },
    errorMessage: 'Error al cargar los actos',
  })
  return data.events || []
}

export async function fetchPayout(token, slug, payoutId, options) {
  const data = await api.get(`${base(slug)}/payouts/${payoutId}`, { ...options, token, errorMessage: 'Paga no encontrada' })
  return data.payout
}

export async function createPayout(token, slug, payload) {
  const data = await api.post(`${base(slug)}/payouts`, payload, { token, errorMessage: 'Error al crear la paga' })
  return data.payout
}

export async function updatePayout(token, slug, payoutId, payload) {
  const data = await api.patch(`${base(slug)}/payouts/${payoutId}`, payload, { token, errorMessage: 'Error al guardar la paga' })
  return data.payout
}

export async function deletePayout(token, slug, payoutId) {
  await api.delete(`${base(slug)}/payouts/${payoutId}`, { token, errorMessage: 'Error al eliminar la paga' })
}

const payoutAction = (action) => async (token, slug, payoutId) => {
  const data = await api.post(`${base(slug)}/payouts/${payoutId}/${action}`, undefined, { token })
  return data.payout
}

export const recalculatePayout = payoutAction('recalculate')
export const markPayoutPaid = payoutAction('mark-paid')
export const reopenPayout = payoutAction('reopen')

export async function setPayoutMemberPaid(token, slug, payoutId, memberId, pagado) {
  const data = await api.patch(`${base(slug)}/payouts/${payoutId}/members/${memberId}`, { pagado }, { token })
  return data.payout
}

// Quita tildes y símbolos para el nombre del archivo.
const slugify = (text) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()

/** PDF completo de la paga o, con `member`, solo la hoja de ese músico. */
export function downloadPayoutPdf(token, slug, payout, member = null) {
  const path = `${base(slug)}/payouts/${payout.id}/pdf${member ? `?member=${member.member_id}` : ''}`
  const name = [slugify(payout.nombre), member && slugify(member.nombre)].filter(Boolean).join('-')
  return download(path, { token, filename: `paga-${name || payout.id}.pdf` })
}

export async function setAllPayoutMembersPaid(token, slug, payoutId, pagado) {
  const data = await api.patch(`${base(slug)}/payouts/${payoutId}/members`, { pagado }, { token })
  return data.payout
}

// ─── Balance e ingresos/gastos ───────────────────────────────────────────

export async function fetchFinanceOverview(token, slug, { year } = {}, options) {
  const data = await api.get(`${base(slug)}/finances/overview`, {
    ...options,
    token,
    params: { year },
    errorMessage: 'Error al cargar el resumen de tesorería',
  })
  return data.overview
}

export async function fetchMovements(token, slug, { year, tipo, categoria } = {}, options) {
  return api.get(`${base(slug)}/finances/movements`, {
    ...options,
    token,
    params: { year, tipo, categoria },
    errorMessage: 'Error al cargar los movimientos',
  })
}

export async function createMovement(token, slug, payload) {
  const data = await api.post(`${base(slug)}/finances/movements`, payload, { token, errorMessage: 'Error al guardar el movimiento' })
  return data.movement
}

export async function updateMovement(token, slug, id, payload) {
  const data = await api.patch(`${base(slug)}/finances/movements/${id}`, payload, { token, errorMessage: 'Error al guardar el movimiento' })
  return data.movement
}

export async function deleteMovement(token, slug, id) {
  await api.delete(`${base(slug)}/finances/movements/${id}`, { token, errorMessage: 'Error al eliminar el movimiento' })
}
