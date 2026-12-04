import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconArrowRight, IconUsers } from '../../components/icons'
import { useAuth } from '../../contexts/AuthContext'
import { createJoinRequest } from '../../services/associations/associationService'

/** Para quien aún no está en ninguna banda: unirse con un código o crear una. */
export default function NoBand({ user, onSent }) {
  const { t } = useTranslation()
  const { token } = useAuth()
  const [code, setCode] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!code.trim()) return
    setSending(true)
    setError('')
    try {
      await createJoinRequest(token, code.trim())
      setCode('')
      onSent(t('home.joinSuccess'))
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="mb-page">
      <section className="mb-hero">
        <p className="mb-hero-eyebrow">{t('myBand.welcomeEyebrow')}</p>
        <h2 className="mb-hero-title">{t('myBand.hello', { name: user?.first_name || user?.name })}</h2>
        <p className="mb-hero-sub">{t('myBand.noBandDesc')}</p>
      </section>

      <div className="mb-grid-2">
        <section className="mb-card">
          <span className="mb-card-icon" aria-hidden><IconUsers /></span>
          <h2 className="mb-card-title">{t('home.joinTitle')}</h2>
          <p className="mb-muted">{t('home.joinDesc')}</p>
          <form className="mb-inline-form" onSubmit={handleSubmit}>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toLowerCase().replace(/\s/g, '-'))}
              placeholder={t('home.joinPlaceholder')}
              aria-label={t('association.inviteCode')}
            />
            <button type="submit" className="fb-btn fb-btn--primary" disabled={sending || !code.trim()}>
              {sending ? t('home.joinSending') : t('home.joinSubmit')}
            </button>
          </form>
          {error && <p className="mb-error" role="alert">{error}</p>}
        </section>

        <section className="mb-card">
          <span className="mb-card-icon" aria-hidden><IconArrowRight /></span>
          <h2 className="mb-card-title">{t('myBand.createTitle')}</h2>
          <p className="mb-muted">{t('myBand.createDesc')}</p>
          <Link to="/admin" className="fb-btn fb-btn--secondary">{t('nav.createAssociation')}</Link>
        </section>
      </div>
    </div>
  )
}
