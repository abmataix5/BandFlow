import { api } from '../../lib/api'

export function login(email, password) {
  return api.post('/login', { email, password }, { errorMessage: 'Error al iniciar sesión' })
}

export function register(formData) {
  return api.post('/register', formData, { errorMessage: 'Error al registrarse' })
}

export async function logout(token) {
  if (!token) return
  // Cerrar sesión nunca debe fallar de cara al usuario.
  await api.post('/logout', undefined, { token }).catch(() => {})
}

export function fetchCurrentUser(token, options) {
  return api.get('/user', { ...options, token }).then((data) => data.user)
}

export function requestPasswordReset(email) {
  return api.post('/forgot-password', { email }, { errorMessage: 'No se ha podido enviar el enlace' })
}

export function resetPassword({ token, email, password, password_confirmation }) {
  return api.post(
    '/reset-password',
    { token, email, password, password_confirmation },
    { errorMessage: 'Error al restablecer contraseña' },
  )
}
