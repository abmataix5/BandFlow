import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../contexts/AuthContext'
import { createJoinRequest } from '../../services/associations/associationService'
import LanguageSelector from '../../components/LanguageSelector/LanguageSelector'
import './JoinPage.scss'

export default function JoinPage() {
  const { t } = useTranslation()
  const { user, token } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const slugFromUrl = searchParams.get('slug') || searchParams.get('join') || ''

  const [slug, setSlug] = useState(slugFromUrl)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (slugFromUrl) setSlug(slugFromUrl)
  }, [slugFromUrl])

  useEffect(() => {
    if (!user) {
      const joinParam = searchParams.get('slug') || searchParams.get('join')
      navigate(joinParam ? `/auth?join=${encodeURIComponent(joinParam)}` : '/auth', { replace: true })
    }
  }, [user, searchParams, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!slug.trim() || !token) return
    setError('')
    setLoading(true)
    try {
      await createJoinRequest(token, slug.trim())
      setSuccess(true)
      setTimeout(() => {
        navigate('/mi-banda', { state: { message: t('home.joinSuccess') }, replace: true })
      }, 2000)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (!user) return null

  if (success) {
    return (
      <div className="join-page">
        <div className="join-page-card join-page-card--success">
          <h1>{t('joinPage.successTitle', 'Solicitud enviada')}</h1>
          <p>{t('home.joinSuccess')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="join-page">
      <div className="join-page-header">
        <Link to="/" className="join-page-logo">FlowBand</Link>
        <LanguageSelector />
      </div>
      <div className="join-page-card">
        <h1>{t('joinPage.title', 'Unirse a una asociación')}</h1>
        <p>{t('joinPage.desc', 'Introduce el código que te haya compartido el administrador para solicitar el acceso.')}</p>
        <form onSubmit={handleSubmit} className="join-page-form">
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s/g, '-'))}
            placeholder={t('home.joinPlaceholder')}
            className="join-page-input"
            autoFocus
          />
          <button type="submit" disabled={loading || !slug.trim()} className="join-page-btn">
            {loading ? t('home.joinSending') : t('home.joinSubmit')}
          </button>
        </form>
        {error && <p className="join-page-error">{error}</p>}
      </div>
    </div>
  )
}
