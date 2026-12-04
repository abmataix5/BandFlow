import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const storageKey = (key) => `fb-scroll:${key}`

function read(key) {
  try {
    const value = sessionStorage.getItem(storageKey(key))
    return value === null ? null : Number(value)
  } catch {
    return null // sessionStorage no disponible (modo privado)
  }
}

function write(key, value) {
  try {
    sessionStorage.setItem(storageKey(key), String(value))
  } catch {
    // Sin sessionStorage simplemente no se recuerda el scroll.
  }
}

/**
 * Recupera el scroll de una página de listado al volver a ella.
 *
 * Los datos llegan de la API después de montar la página, así que el
 * navegador no puede restaurar el scroll solo. La posición se va guardando
 * mientras se hace scroll (al salir ya es tarde: la página se oculta antes de
 * desmontarse) y se aplica una vez, al volver atrás, cuando `ready` es true.
 *
 * No se registra nada hasta entonces: mientras carga, la página es más corta
 * y el navegador recoloca el scroll a 0, lo que pisaría la posición buena.
 */
export function useScrollRestoration(ready) {
  const { key } = useLocation()
  const navigationType = useNavigationType()
  const restored = useRef(false)
  const tracking = useRef(false)

  useEffect(() => {
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (tracking.current) write(key, window.scrollY)
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [key])

  useEffect(() => {
    if (!ready || restored.current) return
    restored.current = true

    const saved = navigationType === 'POP' ? read(key) : null
    requestAnimationFrame(() => {
      if (saved) window.scrollTo(0, saved)
      tracking.current = true
    })
  }, [ready, key, navigationType])
}
