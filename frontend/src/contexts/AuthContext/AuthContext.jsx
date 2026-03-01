import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { login as apiLogin, register as apiRegister, logout as apiLogout } from '../../services/auth'

const AuthContext = createContext(null)

const API_URL = import.meta.env.VITE_APP_API_URL || 'http://localhost:8000/api'
const TOKEN_KEY = 'flowband_token'
const USER_KEY = 'flowband_user'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    const t = token || localStorage.getItem(TOKEN_KEY)
    if (!t) return null
    try {
      const res = await fetch(`${API_URL}/user`, {
        headers: { Authorization: `Bearer ${t}`, Accept: 'application/json' },
      })
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem(TOKEN_KEY)
          localStorage.removeItem(USER_KEY)
          setToken(null)
          setUser(null)
        }
        throw new Error()
      }
      const data = await res.json()
      const userData = data.user
      setUser(userData)
      localStorage.setItem(USER_KEY, JSON.stringify(userData))
      return userData
    } catch {
      return null
    }
  }, [token])

  useEffect(() => {
    const storedToken = localStorage.getItem(TOKEN_KEY)
    const storedUser = localStorage.getItem(USER_KEY)

    if (storedToken) {
      setToken(storedToken)
      if (storedUser) {
        setUser(JSON.parse(storedUser))
      }
      refreshUser().finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const login = async (email, password) => {
    const data = await apiLogin(email, password)
    const { user: userData, token: newToken } = data
    localStorage.setItem(TOKEN_KEY, newToken)
    localStorage.setItem(USER_KEY, JSON.stringify(userData))
    setToken(newToken)
    setUser(userData)
    return userData
  }

  const register = async (formData) => {
    const data = await apiRegister(formData)
    const { user: userData, token: newToken } = data
    localStorage.setItem(TOKEN_KEY, newToken)
    localStorage.setItem(USER_KEY, JSON.stringify(userData))
    setToken(newToken)
    setUser(userData)
    return { user: userData, token: newToken }
  }

  const logout = () => {
    apiLogout(token)
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setToken(null)
    setUser(null)
  }

  const value = {
    user,
    token,
    loading,
    login,
    register,
    logout,
    refreshUser,
    isAdmin: user?.is_admin ?? user?.role === 'admin',
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
