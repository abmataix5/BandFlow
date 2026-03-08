import { useState, useEffect } from 'react'

/**
 * Devuelve un valor debounced del valor de entrada.
 * Útil para búsquedas y filtros que disparan peticiones al API.
 *
 * @param {*} value - Valor a debouncear
 * @param {number} delay - Retraso en ms (por defecto 350)
 * @returns {*} - Valor debounced
 */
export function useDebounce(value, delay = 350) {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debouncedValue
}
