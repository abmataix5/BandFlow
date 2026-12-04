/**
 * Orden de las secciones de la banda, el mismo que usan los listados de los
 * actos (01. Percussió, 02. Tuba, 03. Bombardí…): de la percusión a las maderas
 * agudas y, al final, el abanderado.
 */
const SECTION_ORDER = [
  // Percusión
  ['percusión', 'percusion', 'caja', 'bombo', 'platillos', 'timbales', 'xilófono', 'marimba'],
  ['tuba'],
  ['bombardino'],
  ['trompa'],
  ['trombón tenor', 'trombón bajo', 'trombón'],
  ['trompeta', 'fliscorno'],
  ['saxofón alto', 'saxofón soprano'],
  ['saxofón tenor', 'saxofón barítono'],
  ['clarinete', 'clarinete bajo'],
  ['requinto'],
  ['flauta', 'flautín'],
  ['oboe', 'corno inglés', 'fagot'],
  ['abanderado'],
]

// Instrumentos que no están en la lista: por familia, detrás de su sección natural.
const FAMILY_FALLBACK = { percusion: 0.5, viento_metal: 5.5, viento_madera: 11.5, cuerda: 13, teclado: 14 }

const normalize = (name) => (name || '').trim().toLowerCase()

/** Posición de un instrumento ({ name, family }) en el orden de la banda. Sin instrumento, al final. */
export function sectionRank(instrument) {
  if (!instrument) return 99
  const name = normalize(instrument.name)
  const index = SECTION_ORDER.findIndex((names) => names.includes(name))
  if (index !== -1) return index
  return FAMILY_FALLBACK[instrument.family] ?? 15
}

/** Comparador de instrumentos por sección y, a igualdad, por nombre. */
export function compareInstruments(a, b) {
  return sectionRank(a) - sectionRank(b) || normalize(a?.name).localeCompare(normalize(b?.name), 'es')
}

/** Comparador de personas por apellidos y nombre (ignora acentos y mayúsculas). */
export function compareBySurname(a, b) {
  const key = (p) => `${p.last_name ?? ''} ${p.first_name ?? ''}`.trim() || p.name || ''
  return key(a).localeCompare(key(b), 'es', { sensitivity: 'base' })
}
