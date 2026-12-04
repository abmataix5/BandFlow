import { useState, useEffect, useCallback, useMemo } from 'react'
import { onUnauthorized } from '../../lib/api'
import {
  login as apiLogin,
  register as apiRegister,
  logout as apiLogout,
  fetchCurrentUser,
} from '../../services/auth'
import { AuthContext } from './AuthContext'

const TOKEN_KEY = 'flowband_token'
const USER_KEY = 'flowband_user'
const EMPTY_SESSION = { token: null, user: null }

function readStoredSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) return EMPTY_SESSION
    const storedUser = localStorage.getItem(USER_KEY)
    return { token, user: storedUser ? JSON.parse(storedUser) : null }
  } catch {
    // localStorage bloqueado o JSON corrupto: se empieza sin sesión.
    return EMPTY_SESSION
  }
}

function persistSession({ token, user }) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token)
      localStorage.setItem(USER_KEY, JSON.stringify(user))
    } else {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
    }
  } catch {
    // Sin almacenamiento la sesión vive solo en memoria.
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readStoredSession)
  // Solo hay que esperar si existe un token guardado que validar contra la API.
  const [loading, setLoading] = useState(() => Boolean(session.token))

  const { token, user } = session

  const startSession = useCallback((next) => {
    persistSession(next)
    setSession(next)
  }, [])

  const clearSession = useCallback(() => {
    persistSession(EMPTY_SESSION)
    setSession(EMPTY_SESSION)
  }, [])

  // Un 401 en cualquier petición autenticada significa token caducado o revocado.
  useEffect(() => onUnauthorized(clearSession), [clearSession])

  // Al arrancar se valida el token guardado y se refrescan los datos del usuario.
  useEffect(() => {
    const storedToken = readStoredSession().token
    if (!storedToken) return undefined

    const controller = new AbortController()
    fetchCurrentUser(storedToken, { signal: controller.signal })
      .then((freshUser) => startSession({ token: storedToken, user: freshUser }))
      .catch(() => {
        // 401 → onUnauthorized ya ha limpiado la sesión. Con otros errores
        // (sin red, 500) se mantiene la sesión guardada.
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [startSession])

  /**
   * Vuelve a pedir los datos del usuario. Acepta un token explícito para el
   * instante posterior al registro, cuando el estado aún no se ha propagado.
   */
  const refreshUser = useCallback(
    async (tokenOverride) => {
      const activeToken = tokenOverride ?? token
      if (!activeToken) return null
      try {
        const freshUser = await fetchCurrentUser(activeToken)
        startSession({ token: activeToken, user: freshUser })
        return freshUser
      } catch {
        return null
      }
    },
    [token, startSession],
  )

  const login = useCallback(
    async (email, password) => {
      const data = await apiLogin(email, password)
      startSession({ token: data.token, user: data.user })
      return data.user
    },
    [startSession],
  )

  const register = useCallback(
    async (formData) => {
      const data = await apiRegister(formData)
      startSession({ token: data.token, user: data.user })
      return { user: data.user, token: data.token }
    },
    [startSession],
  )

  const logout = useCallback(() => {
    apiLogout(token)
    clearSession()
  }, [token, clearSession])

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      login,
      register,
      logout,
      refreshUser,
      isAdmin: Boolean(user?.is_admin ?? user?.role === 'admin'),
    }),
    [user, token, loading, login, register, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
