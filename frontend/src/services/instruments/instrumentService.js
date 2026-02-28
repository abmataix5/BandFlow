const API_URL = import.meta.env.VITE_APP_API_URL || 'http://localhost:8000/api'

function getHeaders(token) {
  return {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  }
}

export async function fetchInstruments(token) {
  const res = await fetch(`${API_URL}/instruments`, {
    headers: getHeaders(token),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error al cargar instrumentos')
  return data.instruments || []
}
