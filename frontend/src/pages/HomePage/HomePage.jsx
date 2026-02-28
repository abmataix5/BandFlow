import { useState, useEffect } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../contexts/AuthContext'
import { useAssociation } from '../../contexts/AssociationContext'
import { createJoinRequest } from '../../services/associations/associationService'
import LanguageSelector from '../../components/LanguageSelector/LanguageSelector'
import './HomePage.scss'

export default function HomePage() {
  const { t } = useTranslation()
  const { user, logout, isAdmin, token } = useAuth()
  const { hasAdminAssociation, associations } = useAssociation()
  const navigate = useNavigate()
  const location = useLocation()
  const message = location.state?.message

  const [joinSlug, setJoinSlug] = useState('')
  const [joinLoading, setJoinLoading] = useState(false)
  const [joinError, setJoinError] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const join = params.get('join')
    if (join) setJoinSlug(join)
  }, [location.search])

  const handleLogout = () => {
    logout()
    navigate('/auth')
  }

  const handleJoinRequest = async (e) => {
    e.preventDefault()
    if (!joinSlug.trim() || !token) return
    setJoinError('')
    setJoinLoading(true)
    try {
      await createJoinRequest(token, joinSlug)
      setJoinSlug('')
      navigate('/', { state: { message: t('home.joinSuccess') }, replace: true })
    } catch (err) {
      setJoinError(err.message)
    } finally {
      setJoinLoading(false)
    }
  }

  return (
    <div className="home-page">
      <header className="home-header">
        <h1>FlowBand</h1>
        <div className="home-user">
          <LanguageSelector />
          <Link to="/admin" className="home-admin-link">
            {hasAdminAssociation ? t('nav.adminPanel') : t('nav.createAssociation')}
          </Link>
          <span className="home-role">{isAdmin ? t('home.roleAdmin') : t('home.roleUser')}</span>
          <span className="home-email">{user?.email}</span>
          <button onClick={handleLogout} className="home-logout">
            {t('nav.logout')}
          </button>
        </div>
      </header>
      <main className="home-main">
        {message && (
          <div className="home-message">
            {message}
          </div>
        )}
        <p className="home-welcome">
          {t('home.welcome')}, <strong>{user?.name}</strong>
        </p>
        {user?.phone && (
          <p className="home-phone">{t('home.phone')}: {user.phone}</p>
        )}

        {associations?.length === 0 && (
          <div className="home-join-section">
            <h3>{t('home.joinTitle')}</h3>
            <p>{t('home.joinDesc')}</p>
            <form onSubmit={handleJoinRequest} className="home-join-form">
              <input
                type="text"
                value={joinSlug}
                onChange={(e) => setJoinSlug(e.target.value.toLowerCase().replace(/\s/g, '-'))}
                placeholder={t('home.joinPlaceholder')}
                className="home-join-input"
              />
              <button type="submit" disabled={joinLoading} className="home-join-btn">
                {joinLoading ? t('home.joinSending') : t('home.joinSubmit')}
              </button>
            </form>
            {joinError && <p className="home-join-error">{joinError}</p>}
          </div>
        )}
      </main>
    </div>
  )
}
