import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { resetPassword } from '../../services/auth'
import Logo from '../../components/Logo'
import LanguageSelector from '../../components/LanguageSelector/LanguageSelector'
import './ResetPasswordPage.scss'

export default function ResetPasswordPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const tokenFromUrl = searchParams.get('token') || ''
  const emailFromUrl = searchParams.get('email') || ''

  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const hasValidParams = tokenFromUrl && emailFromUrl

  useEffect(() => {
    if (!hasValidParams) {
      setError(t('resetPassword.invalidLink', 'El enlace no es válido o ha expirado.'))
    }
  }, [hasValidParams, t])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!hasValidParams || !password || !passwordConfirmation) return
    if (password !== passwordConfirmation) {
      setError(t('auth.passwordMismatch'))
      return
    }
    if (password.length < 8) {
      setError(t('auth.passwordMinLength'))
      return
    }
    setError('')
    setLoading(true)
    try {
      await resetPassword({
        token: tokenFromUrl,
        email: emailFromUrl,
        password,
        password_confirmation: passwordConfirmation,
      })
      setSuccess(true)
      setTimeout(() => {
        navigate('/auth', { state: { message: t('resetPassword.successRedirect') }, replace: true })
      }, 2000)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="reset-password-page">
      <div className="reset-password-header">
        <Link to="/" className="reset-password-logo" aria-label="FlowBand"><Logo size={36} /></Link>
        <LanguageSelector />
      </div>
      <div className="reset-password-card">
        <h1>{t('resetPassword.title', 'Establecer contraseña')}</h1>
        <p>{t('resetPassword.desc', 'Introduce tu nueva contraseña. Debe tener al menos 8 caracteres.')}</p>

        {success ? (
          <div className="reset-password-success">
            <p>{t('resetPassword.success', 'Contraseña establecida correctamente. Redirigiendo al inicio de sesión...')}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="reset-password-form">
            <input
              type="email"
              value={emailFromUrl}
              readOnly
              className="reset-password-email"
              aria-label={t('auth.email')}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.password')}
              className="reset-password-input"
              required
              minLength={8}
              autoComplete="new-password"
            />
            <input
              type="password"
              value={passwordConfirmation}
              onChange={(e) => setPasswordConfirmation(e.target.value)}
              placeholder={t('auth.confirmPassword')}
              className="reset-password-input"
              required
              minLength={8}
              autoComplete="new-password"
            />
            <button
              type="submit"
              disabled={loading || !hasValidParams || !password || !passwordConfirmation}
              className="reset-password-btn"
            >
              {loading ? t('common.saving') : t('resetPassword.submit', 'Establecer contraseña')}
            </button>
          </form>
        )}

        {error && <p className="reset-password-error">{error}</p>}
      </div>
    </div>
  )
}
