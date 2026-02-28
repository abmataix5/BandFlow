/**
 * Medalla de antigüedad según años en la asociación:
 * 0-10: Bronce | 10-25: Plata | 25-50: Oro | 50+: Platino
 */
const MEDAL_COLORS = {
  bronze: { fill: '#b87333', stroke: '#8b5a2b' },
  silver: { fill: '#c0c0c0', stroke: '#a0a0a0' },
  gold: { fill: '#ffd700', stroke: '#daa520' },
  platinum: { fill: '#e5e4e2', stroke: '#b8b8b8' },
}

export function getTenureTier(years, months) {
  const totalYears = (years ?? 0) + (months ?? 0) / 12
  if (totalYears >= 50) return 'platinum'
  if (totalYears >= 25) return 'gold'
  if (totalYears >= 10) return 'silver'
  if (totalYears >= 0 || (years != null || months != null)) return 'bronze'
  return null
}

export default function TenureMedal({ years, months, size = 28, title }) {
  const tier = getTenureTier(years, months)
  if (!tier) return null

  const colors = MEDAL_COLORS[tier]

  return (
    <span
      className={`tenure-medal tenure-medal--${tier}`}
      title={title}
      role="img"
      aria-label={title}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="16" cy="12" r="9" fill={colors.fill} stroke={colors.stroke} strokeWidth="1.5" />
        <path d="M16 5l1.5 4.5L22 11l-4.5 1.5L16 17l-1.5-4.5L10 11l4.5-1.5L16 5z" fill={colors.stroke} opacity="0.75" />
        <path d="M11 22h10l1.5 5h-13l1.5-5z" fill={colors.stroke} opacity="0.85" />
      </svg>
    </span>
  )
}
