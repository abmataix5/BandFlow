import { useEffect } from 'react'

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * Accesibilidad básica de un diálogo modal:
 * - al abrirse lleva el foco dentro (al primer campo o al propio diálogo),
 * - mantiene el tabulador dentro del diálogo,
 * - bloquea el scroll de la página de fondo,
 * - al cerrarse devuelve el foco al elemento que lo abrió.
 *
 * @param {import('react').RefObject<HTMLElement>} ref - Contenedor del diálogo.
 * @param {boolean} [enabled=true]
 */
export function useDialogFocus(ref, enabled = true) {
  useEffect(() => {
    const dialog = ref.current
    if (!enabled || !dialog) return undefined

    const previouslyFocused = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusables = () => [...dialog.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null)

    const first = dialog.querySelector('[data-autofocus]') || focusables().find((el) => el.matches('input, select, textarea'))
    if (first) first.focus({ preventScroll: true })
    else {
      if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1')
      dialog.focus({ preventScroll: true })
    }

    const onKeyDown = (e) => {
      if (e.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      if (e.shiftKey && (document.activeElement === firstItem || !dialog.contains(document.activeElement))) {
        e.preventDefault()
        lastItem.focus()
      } else if (!e.shiftKey && document.activeElement === lastItem) {
        e.preventDefault()
        firstItem.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (previouslyFocused instanceof HTMLElement && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true })
      }
    }
  }, [ref, enabled])
}
