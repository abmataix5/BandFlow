import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HiLogin, HiUserAdd, HiUserGroup } from 'react-icons/hi'
import { useAuth } from '../../contexts/AuthContext'
import { joinAssociation } from '../../services/associations/associationService'
import './AuthPage.scss'

const STEP = { choice: 'choice', form: 'form' }
const AUTH_CHOICE = {
  login: 'login',
  registerCreate: 'register-create',
  registerJoin: 'register-join',
}

const CHOICES = [
  {
    id: AUTH_CHOICE.login,
    icon: HiLogin,
    title: 'Iniciar sesión',
    subtitle: 'Ya tengo una cuenta',
  },
  {
    id: AUTH_CHOICE.registerCreate,
    icon: HiUserAdd,
    title: 'Crear cuenta y asociación',
    subtitle: 'Serás administrador',
  },
  {
    id: AUTH_CHOICE.registerJoin,
    icon: HiUserGroup,
    title: 'Crear cuenta y unirme',
    subtitle: 'Necesitas un código de invitación',
  },
]

export default function AuthPage() {
  const { login, register, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(STEP.choice)
  const [authChoice, setAuthChoice] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    password_confirmation: '',
  })

  const handleChoice = (choice) => {
    setAuthChoice(choice)
    setStep(STEP.form)
    setError('')
  }

  const handleBack = () => {
    setStep(STEP.choice)
    setAuthChoice(null)
    setError('')
    setInviteCode('')
  }

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      let userData
      if (authChoice === AUTH_CHOICE.login) {
        userData = await login(form.email, form.password)
      } else {
        if (form.password !== form.password_confirmation) {
          throw new Error('Las contraseñas no coinciden')
        }
        const data = await register({
          name: form.name,
          email: form.email,
          phone: form.phone || undefined,
          password: form.password,
          password_confirmation: form.password_confirmation,
        })
        userData = data.user

        if (authChoice === AUTH_CHOICE.registerJoin && inviteCode.trim() && data.token) {
          await joinAssociation(data.token, inviteCode)
          const refreshed = await refreshUser()
          if (refreshed) userData = refreshed
        }
      }
      navigate(userData?.is_admin ? '/admin' : '/')
    } catch (err) {
      setError(err.message || 'Ha ocurrido un error')
    } finally {
      setLoading(false)
    }
  }

  const isLogin = authChoice === AUTH_CHOICE.login
  const isRegister = authChoice === AUTH_CHOICE.registerCreate || authChoice === AUTH_CHOICE.registerJoin
  const needsInviteCode = authChoice === AUTH_CHOICE.registerJoin

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <h1>FlowBand</h1>
          <p className="auth-subtitle">
            {step === STEP.choice
              ? '¿Cómo quieres empezar?'
              : isLogin
                ? 'Inicia sesión'
                : 'Crea tu cuenta'}
          </p>
        </div>

        {step === STEP.choice ? (
          <div className="auth-choices">
            {CHOICES.map(({ id, icon: Icon, title, subtitle }) => (
              <button
                key={id}
                type="button"
                className="auth-choice"
                onClick={() => handleChoice(id)}
              >
                <Icon className="auth-choice-icon" />
                <span className="auth-choice-title">{title}</span>
                <span className="auth-choice-subtitle">{subtitle}</span>
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form">
            <button type="button" className="auth-back" onClick={handleBack}>
              ← Volver
            </button>

            {error && <div className="auth-error">{error}</div>}

            {isRegister && (
              <>
                <div className="auth-field">
                  <label htmlFor="name">Nombre</label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Tu nombre"
                    required
                    autoComplete="name"
                  />
                </div>

                {needsInviteCode && (
                  <div className="auth-field">
                    <label htmlFor="inviteCode">Código de invitación</label>
                    <input
                      id="inviteCode"
                      type="text"
                      value={inviteCode}
                      onChange={(e) => {
                        setInviteCode(e.target.value.toUpperCase())
                        setError('')
                      }}
                      placeholder="ABC123"
                      maxLength={12}
                      required
                    />
                  </div>
                )}
              </>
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

            {isRegister && (
              <div className="auth-field">
                <label htmlFor="phone">Teléfono (opcional)</label>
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
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                minLength={8}
              />
            </div>

            {isRegister && (
              <div className="auth-field">
                <label htmlFor="password_confirmation">Confirmar contraseña</label>
                <input
                  id="password_confirmation"
                  name="password_confirmation"
                  type="password"
                  value={form.password_confirmation}
                  onChange={handleChange}
                  placeholder="••••••••"
                  required
                  autoComplete="new-password"
                />
              </div>
            )}

            <button type="submit" className="auth-submit" disabled={loading}>
              {loading
                ? 'Espera...'
                : isLogin
                  ? 'Iniciar sesión'
                  : 'Registrarse'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
