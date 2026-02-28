import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { HiLogin, HiUserAdd, HiUserGroup, HiArrowLeft, HiArrowRight, HiCheck, HiBadgeCheck, HiShieldCheck, HiPhotograph } from 'react-icons/hi'
import { useAuth } from '../../contexts/AuthContext'
import { useAssociation } from '../../contexts/AssociationContext'
import { createJoinRequest, fetchAssociationPublic } from '../../services/associations/associationService'
import LanguageSelector from '../../components/LanguageSelector/LanguageSelector'
import authHero from '../../assets/auth.jpeg'
import './AuthPage.scss'

const STEP = { choice: 'choice', form: 'form' }
const FORM_STEP = { user: 'user', association: 'association' }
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

const getChoices = (t) => [
  {
    id: AUTH_CHOICE.login,
    icon: HiLogin,
    title: t('auth.login'),
    subtitle: t('auth.loginSubtitle'),
  },
  {
    id: AUTH_CHOICE.registerCreate,
    icon: HiUserAdd,
    title: t('association.createAssociation'),
    subtitle: t('auth.createAssociationSubtitle'),
  },
  {
    id: AUTH_CHOICE.registerJoin,
    icon: HiUserGroup,
    title: t('auth.joinAssociation'),
    subtitle: t('auth.joinAssociationSubtitle'),
  },
]

export default function AuthPage() {
  const { t } = useTranslation()
  const { login, register } = useAuth()
  const { createAssociation } = useAssociation()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const successMessage = location.state?.message
  // Detecta ?join=slug también cuando el = viene URL-encodeado (%3D)
  const joinFromUrl = searchParams.get('join') || (() => {
    try {
      const decoded = decodeURIComponent(window.location.search.slice(1))
      const match = decoded.match(/(?:^|&)join=([^&]+)/)
      return match ? match[1] : ''
    } catch {
      return ''
    }
  })()
  const logoInputRef = useRef(null)
  const [step, setStep] = useState(() => (joinFromUrl ? STEP.form : STEP.choice))
  const [formStep, setFormStep] = useState(FORM_STEP.user)
  const [authChoice, setAuthChoice] = useState(() => (joinFromUrl ? AUTH_CHOICE.registerJoin : null))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [associationSlug, setAssociationSlug] = useState('')
  const [joinAssociation, setJoinAssociation] = useState(null)
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    password_confirmation: '',
  })
  const [associationForm, setAssociationForm] = useState({
    name: '',
    slug: '',
    location: '',
    phone: '',
    email: '',
    logo: null,
    logoPreview: null,
  })

  useEffect(() => {
    if (joinFromUrl) {
      setAssociationSlug(joinFromUrl)
      setStep(STEP.form)
      setAuthChoice(AUTH_CHOICE.registerJoin)
      setFormStep(FORM_STEP.user)
      fetchAssociationPublic(joinFromUrl).then((a) => setJoinAssociation(a))
    } else {
      setJoinAssociation(null)
    }
  }, [joinFromUrl])

  const handleChoice = (choice) => {
    setAuthChoice(choice)
    setStep(STEP.form)
    setFormStep(FORM_STEP.user)
    setError('')
  }

  const handleBack = () => {
    if (joinFromUrl) {
      window.location.href = '/auth'
      return
    }
    if (authChoice === AUTH_CHOICE.registerCreate && formStep === FORM_STEP.association) {
      setFormStep(FORM_STEP.user)
      setError('')
    } else {
      setStep(STEP.choice)
      setAuthChoice(null)
      setFormStep(FORM_STEP.user)
      setError('')
      setAssociationSlug('')
      setAssociationForm({ name: '', slug: '', location: '', phone: '', email: '', logo: null, logoPreview: null })
      if (logoInputRef.current) logoInputRef.current.value = ''
    }
  }

  const handleNextToAssociation = () => {
    if (form.password !== form.password_confirmation) {
      setError('Las contraseñas deben coincidir')
      return
    }
    if (form.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres')
      return
    }
    setError('')
    setFormStep(FORM_STEP.association)
  }

  const slugify = (s) =>
    s.replace(/\s+/g, '-').replace(/[^a-z0-9\-]/gi, '').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase()

  const handleAssociationNameChange = (e) => {
    const v = e.target.value
    setAssociationForm((prev) => {
      const shouldUpdateSlug = !prev.slug || prev.slug === slugify(prev.name)
      const slug = shouldUpdateSlug ? slugify(v) : prev.slug
      return { ...prev, name: v, slug }
    })
  }

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('El logo debe ser una imagen (JPG, PNG, etc.)')
        return
      }
      const reader = new FileReader()
      reader.onload = () => setAssociationForm((prev) => ({ ...prev, logo: file, logoPreview: reader.result }))
      reader.readAsDataURL(file)
    } else {
      setAssociationForm((prev) => ({ ...prev, logo: null, logoPreview: null }))
    }
  }

  const removeLogo = () => {
    setAssociationForm((prev) => ({ ...prev, logo: null, logoPreview: null }))
    if (logoInputRef.current) logoInputRef.current.value = ''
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
        if (joinFromUrl) {
          navigate(`/join?slug=${encodeURIComponent(joinFromUrl)}`, { replace: true })
          return
        }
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

        if ((authChoice === AUTH_CHOICE.registerJoin || joinFromUrl) && (associationSlug.trim() || joinFromUrl) && data.token) {
          const slugToJoin = joinFromUrl || associationSlug.trim()
          await createJoinRequest(data.token, slugToJoin)
          navigate('/', { state: { message: t('home.joinSuccess') }, replace: true })
          return
        }

        if (authChoice === AUTH_CHOICE.registerCreate && data.token) {
          await createAssociation({
            name: associationForm.name.trim(),
            slug: associationForm.slug.trim() || undefined,
            location: associationForm.location.trim() || undefined,
            phone: associationForm.phone.trim() || undefined,
            email: associationForm.email.trim() || undefined,
            logo: associationForm.logo || undefined,
          }, data.token)
          navigate('/admin')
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
  const needsAssociationData = authChoice === AUTH_CHOICE.registerCreate
  const isUserStep = formStep === FORM_STEP.user
  const isAssociationStep = formStep === FORM_STEP.association

  const [testimonialIndex, setTestimonialIndex] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setTestimonialIndex((i) => (i + 1) % TESTIMONIALS.length)
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className={`auth-page${joinFromUrl ? ' auth-page--join' : ''}`}>
      <div className="auth-language-selector">
        <LanguageSelector />
      </div>
      {!joinFromUrl && <div className="auth-panel auth-panel--brand">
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
      </div>}

      <div className="auth-panel auth-panel--form">
        <div className="auth-mobile-hero" aria-hidden>
          <img src={authHero} alt="" />
        </div>
        <div className="auth-card">
          {successMessage && (
            <div className="auth-success-message" role="status">
              {successMessage}
            </div>
          )}
          {joinFromUrl && (
            <div className={`auth-join-badge ${joinAssociation?.logo_url ? 'auth-join-badge--with-logo' : ''}`}>
              <div className="auth-join-badge-visual">
                {joinAssociation?.logo_url ? (
                  <img src={joinAssociation.logo_url} alt="" className="auth-join-badge-logo" />
                ) : (
                  <span className="auth-join-badge-icon-wrap">
                    <HiUserGroup className="auth-join-badge-icon" aria-hidden />
                  </span>
                )}
              </div>
              <div className="auth-join-badge-text">
                <span className="auth-join-badge-label">{t('auth.joinFromLinkBadge', 'Has entrado por enlace de invitación. Te unirás a:')}</span>
                <strong className="auth-join-badge-name">{joinAssociation?.name || joinFromUrl}</strong>
              </div>
            </div>
          )}

          <div className="auth-header">
            <p className="auth-subtitle">
              {joinFromUrl
                ? t('auth.joinFromLinkTitle', 'Crea tu cuenta para unirte a la asociación')
                : step === STEP.choice
                  ? t('auth.chooseOption', 'Elige una opción para continuar')
                  : isLogin
                    ? t('auth.loginSubtitle')
                    : needsAssociationData && isAssociationStep
                      ? t('auth.step2Association', 'Paso 2 de 2 — Datos de tu asociación')
                      : needsAssociationData
                        ? t('auth.step1User', 'Paso 1 de 2 — Tus datos para crear la cuenta')
                        : t('auth.registerSubtitle', 'Completa tus datos para registrarte')}
            </p>
          </div>

          {(step === STEP.choice && !joinFromUrl) ? (
            <div className="auth-choices">
              {getChoices(t).map(({ id, icon: Icon, title, subtitle }) => (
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
              {error && (
                <div className="auth-error" role="alert">
                  {error}
                </div>
              )}

              {/* Paso 1: datos de usuario (login, registerJoin, o registerCreate paso 1) */}
              {(isLogin || isUserStep || needsAssociationSlug) && (
                <>
                  {isRegister && (
                    <div className="auth-field">
                      <label htmlFor="name">Tu nombre</label>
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
                  )}

                  {needsAssociationSlug && !joinFromUrl && (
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

                  {needsAssociationData && isUserStep ? (
                    <button type="button" className="auth-submit" onClick={handleNextToAssociation}>
                      Siguiente
                    </button>
                  ) : !needsAssociationData && (
                    <button type="submit" className="auth-submit" disabled={loading}>
                      {loading ? 'Procesando...' : isLogin ? 'Entrar' : 'Crear cuenta'}
                    </button>
                  )}
                </>
              )}

              {/* Paso 2: datos de asociación (solo registerCreate) */}
              {needsAssociationData && isAssociationStep && (
                <>
                  <div className="auth-field auth-field--logo">
                    <label>Logo (opcional)</label>
                    <div className="auth-logo-upload">
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleLogoChange}
                        className="auth-logo-input"
                        id="auth-logo"
                      />
                      {associationForm.logoPreview ? (
                        <div className="auth-logo-preview">
                          <img src={associationForm.logoPreview} alt="Vista previa" />
                          <button type="button" className="auth-logo-remove" onClick={removeLogo}>
                            Quitar
                          </button>
                        </div>
                      ) : (
                        <label htmlFor="auth-logo" className="auth-logo-placeholder">
                          <HiPhotograph />
                          <span>Subir logo</span>
                        </label>
                      )}
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="associationName">Nombre de la asociación</label>
                    <input
                      id="associationName"
                      type="text"
                      value={associationForm.name}
                      onChange={handleAssociationNameChange}
                      placeholder="Ej: Banda Municipal de Valencia"
                      required
                    />
                  </div>

                  <div className="auth-field">
                    <label htmlFor="associationSlugCreate">Código de la asociación</label>
                    <input
                      id="associationSlugCreate"
                      type="text"
                      value={associationForm.slug}
                      onChange={(e) => setAssociationForm((p) => ({ ...p, slug: e.target.value.toLowerCase().replace(/\s/g, '-') }))}
                      placeholder="ej: banda-municipal-valencia"
                    />
                    <span className="auth-hint">Solo minúsculas, números y guiones</span>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="associationLocation">Ubicación</label>
                    <input
                      id="associationLocation"
                      type="text"
                      value={associationForm.location}
                      onChange={(e) => setAssociationForm((p) => ({ ...p, location: e.target.value }))}
                      placeholder="Ej: Valencia, España"
                    />
                  </div>

                  <div className="auth-field">
                    <label htmlFor="associationPhone">Teléfono de la asociación</label>
                    <input
                      id="associationPhone"
                      type="tel"
                      value={associationForm.phone}
                      onChange={(e) => setAssociationForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="+34 600 000 000"
                    />
                  </div>

                  <div className="auth-field">
                    <label htmlFor="associationEmail">Email de contacto</label>
                    <input
                      id="associationEmail"
                      type="email"
                      value={associationForm.email}
                      onChange={(e) => setAssociationForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="contacto@asociacion.com"
                    />
                  </div>

                  <button type="submit" className="auth-submit" disabled={loading}>
                    {loading ? 'Procesando...' : 'Crear cuenta y asociación'}
                  </button>
                </>
              )}

              <button type="button" className="auth-back auth-back--bottom" onClick={handleBack}>
                <HiArrowLeft aria-hidden />
                {joinFromUrl ? t('auth.backToAuth', 'Ver otras opciones') : t('auth.back', 'Volver')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
