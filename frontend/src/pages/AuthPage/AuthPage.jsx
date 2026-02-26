import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { HiLogin, HiUserAdd, HiUserGroup, HiArrowLeft, HiArrowRight, HiCheck, HiBadgeCheck, HiShieldCheck } from 'react-icons/hi'
import { useAuth } from '../../contexts/AuthContext'
import { createJoinRequest } from '../../services/associations/associationService'
import authHero from '../../assets/auth.jpeg'
import './AuthPage.scss'

const STEP = { choice: 'choice', form: 'form' }
const AUTH_CHOICE = {
  login: 'login',
  registerCreate: 'register-create',
  registerJoin: 'register-join',
}

const TESTIMONIALS = [
  {
    quote: 'Por fin una herramienta que entiende cómo trabajamos. Todo centralizado y sin papeleos.',
    author: 'Director de banda municipal',
  },
  {
    quote: 'Las solicitudes de entrada se gestionan en minutos. Antes perdíamos horas con emails y hojas de cálculo.',
    author: 'Presidenta de asociación musical',
  },
  {
    quote: 'Sencillo, intuitivo y gratis para empezar. Exactamente lo que necesitaba nuestra orquesta.',
    author: 'Administrador de orquesta sinfónica',
  },
  {
    quote: 'Controlamos miembros, eventos y cuentas desde un solo sitio. La junta está encantada.',
    author: 'Secretario de banda de música',
  },
]

const CHOICES = [
  {
    id: AUTH_CHOICE.login,
    icon: HiLogin,
    title: 'Iniciar sesión',
    subtitle: 'Entra con tu email y contraseña',
  },
  {
    id: AUTH_CHOICE.registerCreate,
    icon: HiUserAdd,
    title: 'Crear asociación',
    subtitle: 'Regístrate y crea tu primera asociación como administrador',
  },
  {
    id: AUTH_CHOICE.registerJoin,
    icon: HiUserGroup,
    title: 'Unirme a una asociación',
    subtitle: 'Regístrate e introduce el código que te haya dado el administrador',
  },
]

export default function AuthPage() {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(STEP.choice)
  const [authChoice, setAuthChoice] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [associationSlug, setAssociationSlug] = useState('')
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
    setAssociationSlug('')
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
          throw new Error('Las contraseñas deben coincidir')
        }
        const data = await register({
          name: form.name,
          email: form.email,
          phone: form.phone || undefined,
          password: form.password,
          password_confirmation: form.password_confirmation,
        })
        userData = data.user

        if (authChoice === AUTH_CHOICE.registerJoin && associationSlug.trim() && data.token) {
          await createJoinRequest(data.token, associationSlug)
          navigate('/', { state: { message: 'Solicitud enviada. El administrador la revisará y te notificará.' } })
          return
        }
      }
      navigate(userData?.is_admin ? '/admin' : '/')
    } catch (err) {
      setError(err.message || 'Algo ha fallado. Inténtalo de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  const isLogin = authChoice === AUTH_CHOICE.login
  const isRegister = authChoice === AUTH_CHOICE.registerCreate || authChoice === AUTH_CHOICE.registerJoin
  const needsAssociationSlug = authChoice === AUTH_CHOICE.registerJoin

  const [testimonialIndex, setTestimonialIndex] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setTestimonialIndex((i) => (i + 1) % TESTIMONIALS.length)
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="auth-page">
      <div className="auth-panel auth-panel--brand">
        <div className="auth-brand-hero" aria-hidden>
          <img src={authHero} alt="" />
        </div>
        <div className="auth-brand">
          <div className="auth-brand-content">
            <div className="auth-brand-text">
              <div className="auth-brand-logo">FlowBand</div>
              <h2 className="auth-brand-headline">
                Todo lo que tu banda necesita, en un solo lugar
              </h2>
              <p className="auth-brand-tagline">
                La plataforma pensada para bandas, orquestas y asociaciones musicales. Gestiona miembros, eventos y finanzas sin complicaciones.
              </p>

              <ul className="auth-brand-benefits">
                <li>
                  <HiCheck className="auth-brand-benefit-icon" aria-hidden />
                  <span>Gestiona miembros y solicitudes de entrada en segundos</span>
                </li>
                <li>
                  <HiCheck className="auth-brand-benefit-icon" aria-hidden />
                  <span>Organiza eventos, actuaciones y ensayos</span>
                </li>
                <li>
                  <HiCheck className="auth-brand-benefit-icon" aria-hidden />
                  <span>Controla finanzas e inventario de forma sencilla</span>
                </li>
              </ul>

              <div className="auth-brand-trust">
                <span className="auth-brand-trust-item">
                  <HiBadgeCheck aria-hidden />
                  Gratis para empezar
                </span>
                <span className="auth-brand-trust-item">
                  <HiShieldCheck aria-hidden />
                  Tus datos seguros
                </span>
              </div>
            </div>

            <div className="auth-brand-carousel">
            <button
              type="button"
              className="auth-brand-carousel-arrow auth-brand-carousel-arrow--prev"
              onClick={() => setTestimonialIndex((i) => (i - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)}
              aria-label="Testimonio anterior"
            >
              <HiArrowLeft aria-hidden />
            </button>
            <button
              type="button"
              className="auth-brand-carousel-arrow auth-brand-carousel-arrow--next"
              onClick={() => setTestimonialIndex((i) => (i + 1) % TESTIMONIALS.length)}
              aria-label="Testimonio siguiente"
            >
              <HiArrowRight aria-hidden />
            </button>
            <div className="auth-brand-carousel-track">
              {TESTIMONIALS.map((t, i) => (
                <blockquote
                  key={i}
                  className={`auth-brand-quote ${i === testimonialIndex ? 'auth-brand-quote--active' : ''}`}
                  aria-hidden={i !== testimonialIndex}
                >
                  <p>«{t.quote}»</p>
                  <cite>— {t.author}</cite>
                </blockquote>
              ))}
            </div>
            <div className="auth-brand-carousel-dots" role="tablist" aria-label="Testimonios">
              {TESTIMONIALS.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={i === testimonialIndex}
                  aria-label={`Ver testimonio ${i + 1}`}
                  className={`auth-brand-carousel-dot ${i === testimonialIndex ? 'auth-brand-carousel-dot--active' : ''}`}
                  onClick={() => setTestimonialIndex(i)}
                />
              ))}
            </div>
          </div>
          </div>
        </div>
        <div className="auth-brand-decoration" aria-hidden="true" />
      </div>

      <div className="auth-panel auth-panel--form">
        <div className="auth-mobile-hero" aria-hidden>
          <img src={authHero} alt="" />
        </div>
        <div className="auth-card">
          <div className="auth-header">
            <h1 className="auth-title">FlowBand</h1>
            <p className="auth-subtitle">
              {step === STEP.choice
                ? 'Elige una opción para continuar'
                : isLogin
                  ? 'Introduce tu email y contraseña'
                  : 'Completa tus datos para registrarte'}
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
                  <span className="auth-choice-icon-wrap">
                    <Icon className="auth-choice-icon" />
                  </span>
                  <span className="auth-choice-content">
                    <span className="auth-choice-title">{title}</span>
                    <span className="auth-choice-subtitle">{subtitle}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="auth-form">
              <button type="button" className="auth-back" onClick={handleBack}>
                <HiArrowLeft aria-hidden />
                Volver
              </button>

              {error && (
                <div className="auth-error" role="alert">
                  {error}
                </div>
              )}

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

                  {needsAssociationSlug && (
                    <div className="auth-field">
                      <label htmlFor="associationSlug">Código de la asociación</label>
                      <input
                        id="associationSlug"
                        type="text"
                        value={associationSlug}
                        onChange={(e) => {
                          setAssociationSlug(e.target.value.toLowerCase().replace(/\s/g, '-'))
                          setError('')
                        }}
                        placeholder="ej: banda-municipal-valencia"
                        required
                      />
                      <span className="auth-hint">Pídelo al administrador de la asociación</span>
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
                  ? 'Procesando...'
                  : isLogin
                    ? 'Entrar'
                    : 'Crear cuenta'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
