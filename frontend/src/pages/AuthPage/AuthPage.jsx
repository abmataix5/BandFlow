import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import './AuthPage.scss'

export default function AuthPage() {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('register')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    password_confirmation: '',
  })

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (mode === 'login') {
        await login(form.email, form.password)
      } else {
        if (form.password !== form.password_confirmation) {
          throw new Error('Las contraseñas no coinciden')
        }
        await register({
          name: form.name,
          email: form.email,
          phone: form.phone || undefined,
          password: form.password,
          password_confirmation: form.password_confirmation,
        })
      }
      navigate('/')
    } catch (err) {
      setError(err.message || 'Ha ocurrido un error')
    } finally {
      setLoading(false)
    }
  }

  const toggleMode = () => {
    setMode((prev) => (prev === 'login' ? 'register' : 'login'))
    setError('')
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <h1>FlowBand</h1>
          <p className="auth-subtitle">
            {mode === 'register' ? 'Crea tu cuenta' : 'Inicia sesión'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {error && <div className="auth-error">{error}</div>}

          {mode === 'register' && (
            <div className="auth-field">
              <label htmlFor="name">Nombre</label>
              <input
                id="name"
                name="name"
                type="text"
                value={form.name}
                onChange={handleChange}
                placeholder="Tu nombre"
                required={mode === 'register'}
                autoComplete="name"
              />
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="tu@email.com"
              required
              autoComplete="email"
            />
          </div>

          {mode === 'register' && (
            <div className="auth-field">
              <label htmlFor="phone">Teléfono</label>
              <input
                id="phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="+34 600 000 000"
                autoComplete="tel"
              />
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              placeholder="••••••••"
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={8}
            />
          </div>

          {mode === 'register' && (
            <div className="auth-field">
              <label htmlFor="password_confirmation">Confirmar contraseña</label>
              <input
                id="password_confirmation"
                name="password_confirmation"
                type="password"
                value={form.password_confirmation}
                onChange={handleChange}
                placeholder="••••••••"
                required={mode === 'register'}
                autoComplete="new-password"
              />
            </div>
          )}

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? 'Espera...' : mode === 'register' ? 'Registrarse' : 'Iniciar sesión'}
          </button>
        </form>

        <div className="auth-toggle">
          <span>
            {mode === 'register' ? '¿Ya tienes cuenta?' : '¿No tienes cuenta?'}
          </span>
          <button type="button" onClick={toggleMode} className="auth-toggle-btn">
            {mode === 'register' ? 'Iniciar sesión' : 'Registrarse'}
          </button>
        </div>
      </div>
    </div>
  )
}
