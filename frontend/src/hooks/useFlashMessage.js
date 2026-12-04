import { useState, useEffect, useRef, useCallback } from 'react'

/**
 * Mensaje temporal (p. ej. "Guardado correctamente") que se oculta solo.
 *
 * @returns {[string, (text: string) => void]}
 */
export function useFlashMessage(duration = 3000) {
  const [message, setMessage] = useState('')
  const timer = useRef(null)

  const show = useCallback(
    (text) => {
      clearTimeout(timer.current)
      setMessage(text)
      timer.current = setTimeout(() => setMessage(''), duration)
    },
    [duration],
  )

  useEffect(() => () => clearTimeout(timer.current), [])

  return [message, show]
}
