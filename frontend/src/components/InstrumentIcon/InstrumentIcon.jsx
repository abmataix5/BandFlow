import { createElement } from 'react'
import { IconClarinet, IconDrum, IconNote, IconPiano, IconStrings, IconTrumpet } from '../icons'

/** Familia de instrumento → icono del set de FlowBand. */
const FAMILY_ICONS = {
  cuerda: IconStrings,
  viento_madera: IconClarinet,
  viento_metal: IconTrumpet,
  percusion: IconDrum,
  teclado: IconPiano,
}

/**
 * Icono de instrumento según su familia
 * (cuerda, viento_madera, viento_metal, percusion o teclado).
 */
export default function InstrumentIcon({ family, ...props }) {
  const key = typeof family === 'string' ? family.toLowerCase().trim() : ''
  return createElement(FAMILY_ICONS[key] ?? IconNote, props)
}
