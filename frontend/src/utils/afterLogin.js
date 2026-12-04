/**
 * Página a la que volver tras iniciar sesión (p. ej. el enlace del QR de
 * asistencia abierto sin sesión). Vive en sessionStorage: solo esta pestaña.
 */
const KEY = 'flowband_after_login'

export function setAfterLogin(path) {
  try {
    sessionStorage.setItem(KEY, path)
  } catch {
    // Sin almacenamiento se vuelve al inicio, como siempre.
  }
}

export function peekAfterLogin() {
  try {
    const path = sessionStorage.getItem(KEY)
    return path && path.startsWith('/') && !path.startsWith('//') ? path : null
  } catch {
    return null
  }
}

export function clearAfterLogin() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nada que limpiar.
  }
}
