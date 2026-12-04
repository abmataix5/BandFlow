import { useId } from 'react'
import './Logo.scss'

/**
 * Símbolo de FlowBand.
 *
 * Una "F" que es a la vez una nota: la plica y la cabeza forman la letra y sus
 * dos brazos son ondas ("flow") en lugar de corchetes rectos. Detrás, un
 * pentagrama que ondula. El verde menta es el del afinador cuando la nota
 * está en su sitio.
 */
export function LogoMark({ size = 36, className = '', title = 'FlowBand' }) {
  const id = useId()
  const bg = `${id}-bg`
  const mint = `${id}-mint`
  const glow = `${id}-glow`
  const tile = `${id}-tile`

  return (
    <svg
      className={`fb-logo-mark ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b2d35" />
          <stop offset="1" stopColor="#090f12" />
        </linearGradient>
        <linearGradient id={mint} gradientUnits="userSpaceOnUse" x1="12" y1="54" x2="54" y2="12">
          <stop offset="0" stopColor="#17b07c" />
          <stop offset="0.55" stopColor="#5fe3b0" />
          <stop offset="1" stopColor="#b6fbe2" />
        </linearGradient>
        <radialGradient id={glow} cx="0.28" cy="0.78" r="0.75">
          <stop offset="0" stopColor="#17b07c" stopOpacity="0.42" />
          <stop offset="1" stopColor="#17b07c" stopOpacity="0" />
        </radialGradient>
        <clipPath id={tile}>
          <rect width="64" height="64" rx="17" />
        </clipPath>
      </defs>

      <rect width="64" height="64" rx="17" fill={`url(#${bg})`} />
      <rect width="64" height="64" rx="17" fill={`url(#${glow})`} />

      {/* Pentagrama que ondula */}
      <g clipPath={`url(#${tile})`} fill="none" stroke="#fff" strokeOpacity="0.07" strokeWidth="1.2">
        <path d="M-4 41c12-9 22-9 36 0s24 9 36 0" />
        <path d="M-4 47c12-9 22-9 36 0s24 9 36 0" />
        <path d="M-4 53c12-9 22-9 36 0s24 9 36 0" />
        <path d="M-4 59c12-9 22-9 36 0s24 9 36 0" />
      </g>
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="16.25" fill="none" stroke="#fff" strokeOpacity="0.1" strokeWidth="1.5" />

      {/* La F-nota: plica y dos brazos en onda */}
      <g fill="none" stroke={`url(#${mint})`} strokeLinecap="round" strokeLinejoin="round">
        <path d="M25.5 45.5V15" strokeWidth="5.5" />
        <path d="M25.5 15c6.5 0 8.5 7.5 14.5 7.5s8-6.5 13.5-6.5" strokeWidth="5.5" />
        <path d="M25.5 30c5 0 6.5 5.5 11.5 5.5s6-4.5 10-4.5" strokeWidth="4.5" />
      </g>
      <ellipse cx="18.5" cy="47" rx="9" ry="6.8" transform="rotate(-22 18.5 47)" fill={`url(#${mint})`} />
    </svg>
  )
}

/**
 * Logotipo completo: símbolo + nombre.
 * `tone="light"` para fondos oscuros, `tone="dark"` para fondos claros.
 */
export default function Logo({ size = 36, tone = 'dark', className = '' }) {
  return (
    <span className={`fb-logo fb-logo--${tone} ${className}`.trim()}>
      <LogoMark size={size} title="" />
      <span className="fb-logo-word" style={{ fontSize: size * 0.64 }}>
        Flow<span>Band</span>
      </span>
    </span>
  )
}
