import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/**
 * Modal ligado al historial: abrirlo añade una entrada al historial, así el
 * botón atrás del navegador (o el gesto de deslizar en el móvil) cierra el
 * modal en lugar de sacarte de la página.
 *
 * - `open(data)` abre el modal guardando `data` (debe ser serializable).
 * - `close()` lo cierra retrocediendo esa entrada del historial.
 *
 * Si la página se recarga con el modal abierto, se cierra: el formulario se
 * habría perdido igualmente y así no reaparece con datos viejos.
 *
 * @param {string} id - Identificador único del modal en la página.
 * @returns {{ isOpen: boolean, data: any, open: (data?: any) => void, close: () => void }}
 */
export function useHistoryModal(id) {
  const location = useLocation()
  const navigate = useNavigate()
  const isOpen = location.state?.modal === id
  const openedHere = useRef(false)

  const locationRef = useRef(location)
  useEffect(() => {
    locationRef.current = location
  })

  // Al montar con el modal ya en el historial (recarga o "adelante"), se limpia.
  useEffect(() => {
    if (!isOpen) return
    const { pathname, search, state } = locationRef.current
    navigate(`${pathname}${search}`, { replace: true, state: { ...state, modal: undefined, modalData: undefined } })
    // Solo al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const open = useCallback(
    (data) => {
      const { pathname, search, state } = locationRef.current
      openedHere.current = true
      navigate(`${pathname}${search}`, { state: { ...state, modal: id, modalData: data ?? null } })
    },
    [id, navigate],
  )

  const close = useCallback(() => {
    if (locationRef.current.state?.modal !== id) return
    if (openedHere.current) {
      openedHere.current = false
      navigate(-1)
    } else {
      const { pathname, search, state } = locationRef.current
      navigate(`${pathname}${search}`, { replace: true, state: { ...state, modal: undefined, modalData: undefined } })
    }
  }, [id, navigate])

  // Si se cierra con "atrás", la entrada ya no es nuestra.
  useEffect(() => {
    if (!isOpen) openedHere.current = false
  }, [isOpen])

  return { isOpen, data: isOpen ? location.state?.modalData : undefined, open, close }
}
