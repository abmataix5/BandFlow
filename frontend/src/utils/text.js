/**
 * Iniciales de un nombre (máx. 2 letras): "Ana Ramírez Díaz" → "AR".
 */
export function getInitials(name) {
  if (!name || typeof name !== 'string') return ''
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  const letters = words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0]
  return letters.toUpperCase()
}
