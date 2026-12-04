/**
 * Exportaciones de una paga en el navegador: CSV para hoja de cálculo y
 * mensaje de texto para enviar a cada músico.
 */

const csvCell = (value) => {
  const text = String(value ?? '')
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

// Importes con coma decimal, como los espera Excel en castellano.
const amount = (value) => Number(value || 0).toFixed(2).replace('.', ',')

/** CSV con una fila por músico y acto, y el total de cada músico. */
export function downloadPayoutCsv(payout, t) {
  const header = [t('finances.musician'), t('finances.act'), t('finances.date'), t('finances.quota'), '%', t('finances.share'), t('finances.car'), t('finances.total'), t('finances.paid')]
  const rows = [header]

  for (const m of payout.musicos) {
    for (const a of m.actos) {
      rows.push([m.nombre, a.evento, a.fecha_hora.slice(0, 10), a.participa ? amount(a.cuota) : '', a.participa ? a.porcentaje : '', amount(a.reparto), amount(a.coche), amount(a.total), ''])
    }
    rows.push([m.nombre, t('finances.total').toUpperCase(), '', '', '', amount(m.reparto), amount(m.coche), amount(m.total), m.pagado ? t('finances.yes') : t('finances.no')])
  }

  // BOM para que Excel reconozca las tildes; «;» como separador de columnas.
  const csv = '﻿' + rows.map((row) => row.map(csvCell).join(';')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `paga-${payout.nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Texto para enviar a un músico con el detalle de su paga. */
export function musicianMessage({ payout, musician, association, fmt, t }) {
  const lines = [
    t('finances.messageGreeting', { name: musician.nombre.split(' ')[0] }),
    t('finances.messageIntro', { payout: payout.nombre, association: association?.name ?? '' }),
    '',
    ...musician.actos.map((a) => `• ${fmt.date(a.fecha_hora)} · ${a.evento}: ${fmt.eur(a.total)}${a.coche > 0 ? ` (${t('finances.carIncluded', { amount: fmt.eur(a.coche) })})` : ''}`),
    '',
    t('finances.messageTotal', { total: fmt.eur(musician.total), count: musician.num_actos }),
  ]
  return lines.join('\n')
}
