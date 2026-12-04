import { useState, useEffect, useRef, useCallback } from 'react'

/**
 * Carga datos remotos cada vez que cambia `key` y los mantiene en estado.
 *
 * - `key`: identifica la consulta (p. ej. `JSON.stringify(params)`); con `null`
 *   no se pide nada.
 * - `fetcher(signal)`: devuelve la promesa con los datos. La petición anterior
 *   se cancela al cambiar la clave o desmontar, así una respuesta lenta nunca
 *   pisa a otra más reciente.
 * - Mientras llega la nueva respuesta se conservan los datos anteriores
 *   (`loading` indica que hay una carga en curso).
 *
 * @returns {{ data: any, error: string, loading: boolean, reload: () => void }}
 */
export function useQuery(key, fetcher, initialData = null) {
  const [state, setState] = useState({ key: null, data: initialData, error: '' })
  const [version, setVersion] = useState(0)

  // Siempre se usa el fetcher del último render sin convertirlo en dependencia.
  const fetcherRef = useRef(fetcher)
  useEffect(() => {
    fetcherRef.current = fetcher
  })

  useEffect(() => {
    if (key == null) return undefined

    const controller = new AbortController()

    fetcherRef
      .current(controller.signal)
      .then((data) => setState({ key, data, error: '' }))
      .catch((error) => {
        if (error.name === 'AbortError') return
        setState((prev) => ({ key, data: prev.data, error: error.message || 'Error' }))
      })

    return () => controller.abort()
  }, [key, version])

  const reload = useCallback(() => setVersion((current) => current + 1), [])

  const settled = state.key === key

  return {
    data: key == null ? initialData : state.data,
    error: settled ? state.error : '',
    loading: key != null && !settled,
    reload,
  }
}
