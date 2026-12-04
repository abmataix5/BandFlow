/**
 * Al subir varias particellas a la vez se adivina el instrumento por el
 * nombre del archivo: "03 - Trompeta 1ª.pdf" → Trompeta, nombre "Trompeta 1ª".
 */
const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Alias habituales en los nombres de archivo de las editoriales. */
const ALIASES = {
  'Saxofón alto': ['saxo alto', 'sax alto', 'alto sax', 'saxofon alto'],
  'Saxofón tenor': ['saxo tenor', 'sax tenor', 'tenor sax', 'saxofon tenor'],
  'Saxofón barítono': ['saxo baritono', 'sax baritono', 'baritone sax'],
  'Saxofón soprano': ['saxo soprano', 'sax soprano'],
  'Trombón tenor': ['trombon', 'trombone'],
  'Trombón bajo': ['trombon bajo', 'bass trombone'],
  Trompeta: ['trompeta', 'trumpet', 'fliscorno', 'flugelhorn'],
  Clarinete: ['clarinete', 'clarinet', 'requinto'],
  Flauta: ['flauta', 'flute', 'flautin', 'piccolo'],
  Bombardino: ['bombardino', 'euphonium', 'baritono'],
  Trompa: ['trompa', 'horn'],
  Tuba: ['tuba'],
  Caja: ['caja', 'snare'],
  Bombo: ['bombo', 'bass drum'],
  Platillos: ['platillos', 'cymbals'],
  Timbales: ['timbales', 'timpani'],
}

export function cleanPartName(filename) {
  return filename
    .replace(/\.[^.]+$/, '')
    .replace(/^[\d\s._-]+/, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || filename
}

export function guessInstrument(filename, instruments) {
  const name = normalize(filename)
  let best = null
  let bestLength = 0
  for (const instrument of instruments) {
    const candidates = [instrument.name, ...(ALIASES[instrument.name] ?? [])].map(normalize)
    for (const candidate of candidates) {
      if (candidate.length > bestLength && name.includes(candidate)) {
        best = instrument
        bestLength = candidate.length
      }
    }
  }
  // "Guion", "Director", "Score" → papel general (sin instrumento).
  if (!best && /(guion|director|score|full|partitura general)/.test(name)) return null
  return best
}
