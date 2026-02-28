const API_URL = import.meta.env.VITE_APP_API_URL || 'http://localhost:8000/api'

export async function login(email, password) {
  const res = await fetch(`${API_URL}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const data = await res.json()
  if (!res.ok) {
    const msg = data.message || data.errors?.email?.[0] || 'Error al iniciar sesión'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return data
}

export async function register(formData) {
  const res = await fetch(`${API_URL}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(formData),
  })
  const data = await res.json()
  if (!res.ok) {
    const msg = data.message || (data.errors && Object.values(data.errors).flat()[0]) || 'Error al registrarse'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return data
}

export async function logout(token) {
  if (!token) return
  await fetch(`${API_URL}/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  }).catch(() => {})
}

export async function resetPassword({ token, email, password, password_confirmation }) {
  const res = await fetch(`${API_URL}/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ token, email, password, password_confirmation }),
  })
  const data = await res.json()
  if (!res.ok) {
    const msg = data.message || data.errors?.password?.[0] || data.errors?.email?.[0] || 'Error al restablecer contraseña'
    throw new Error(typeof msg === 'string' ? msg : msg[0])
  }
  return data
}
