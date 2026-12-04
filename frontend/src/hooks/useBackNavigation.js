import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/**
 * Para abrir una subpágina recordando desde dónde se viene.
 * Uso: navigate(ruta, { state: fromHere(location) })
 */
export const fromHere = (location) => ({ from: `${location.pathname}${location.search}` })

/**
 * Volver a la página desde la que se llegó, con sus filtros y su scroll.
 *
 * Si se llegó navegando dentro de la app se retrocede en el historial (igual
 * que el botón atrás del navegador). Si la página se abrió directamente, por
 * un enlace o recargando, se va a `fallback`.
 */
export function useBackNavigation(fallback) {
  const navigate = useNavigate()
  const location = useLocation()
  const cameFromApp = Boolean(location.state?.from) && location.key !== 'default'

  return useCallback(() => {
    if (cameFromApp) navigate(-1)
    else navigate(fallback, { replace: true })
  }, [cameFromApp, fallback, navigate])
}
