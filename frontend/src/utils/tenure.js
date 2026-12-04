/**
 * Medalla de antigüedad según los años en la asociación:
 * 0-10 bronce · 10-25 plata · 25-50 oro · 50+ platino
 */
export function getTenureTier(years, months) {
  const totalYears = (years ?? 0) + (months ?? 0) / 12
  if (totalYears >= 50) return 'platinum'
  if (totalYears >= 25) return 'gold'
  if (totalYears >= 10) return 'silver'
  if (totalYears >= 0 || (years != null || months != null)) return 'bronze'
  return null
}

/** «3 años y 2 meses» con las traducciones de miembros. */
export function formatTenure(years, months, t) {
  if (years == null && months == null) return null
  const yearsLabel = years > 0 ? t('membersPage.tenureYears', { count: years }) : null
  const monthsLabel = months > 0 ? t('membersPage.tenureMonths', { count: months }) : null
  if (yearsLabel && monthsLabel) return t('membersPage.tenureYearsMonths', { years: yearsLabel, months: monthsLabel })
  return yearsLabel || monthsLabel || t('membersPage.tenureMonths', { count: 1 })
}
