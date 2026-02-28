import { FaGuitar, FaDrum, FaMusic } from 'react-icons/fa'
import { MdPiano } from 'react-icons/md'

/**
 * Mapeo de familia de instrumento a icono.
 * react-icons tiene: FaGuitar, FaDrum, FaMusic, MdPiano.
 * No hay iconos específicos para violín, saxofón, trompeta, etc.
 */
const FAMILY_ICONS = {
  cuerda: FaGuitar,
  viento_madera: FaMusic,
  viento_metal: FaMusic,
  percusion: FaDrum,
  teclado: MdPiano,
}

const DEFAULT_ICON = FaMusic

/**
 * Obtiene el icono para una familia de instrumento.
 * @param {string} [family] - Familia del instrumento (cuerda, viento_madera, viento_metal, percusion, teclado)
 * @returns {import('react').ComponentType} Componente de icono
 */
export function getInstrumentIcon(family) {
  if (!family || typeof family !== 'string') return DEFAULT_ICON
  const normalized = family.toLowerCase().trim()
  return FAMILY_ICONS[normalized] ?? DEFAULT_ICON
}

/**
 * Icono de instrumento según su familia.
 */
export default function InstrumentIcon({ family, className, size, ...props }) {
  const Icon = getInstrumentIcon(family)
  return (
    <Icon
      className={className}
      size={size}
      aria-hidden
      {...props}
    />
  )
}
