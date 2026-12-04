import { useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Estado de una vista guardado en la query string (?vista=calendario&pagina=2).
 *
 * Al guardarlo en la URL, volver atrás (con el botón de la app o el del
 * navegador) o recargar la página devuelve la vista tal como estaba.
 *
 * - `defaults` define las claves y sus valores por defecto, como texto. Los
 *   valores iguales al defecto no se escriben, para que la URL quede limpia.
 * - `update(patch)` cambia varias claves de una vez y reemplaza la entrada
 *   del historial, así cambiar de pestaña no llena el botón atrás de pasos.
 *
 * @param {Record<string, string>} defaults
 * @returns {[Record<string, string>, (patch: Record<string, unknown>) => void]}
 */
export function useUrlState(defaults) {
  const [searchParams, setSearchParams] = useSearchParams()
  const defaultsRef = useRef(defaults)

  const values = {}
  for (const [key, fallback] of Object.entries(defaults)) {
    values[key] = searchParams.get(key) ?? fallback
  }

  const update = useCallback(
    (patch) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(patch)) {
            const isDefault = value == null || value === '' || String(value) === String(defaultsRef.current[key] ?? '')
            if (isDefault) next.delete(key)
            else next.set(key, String(value))
          }
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  return [values, update]
}

/** Número entero positivo de la URL, con valor por defecto si no es válido. */
export function toPage(value, fallback = 1) {
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}
