import { useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useAssociation } from '../../contexts/AssociationContext'
import { createJoinRequest } from '../../services/associations/associationService'
import './HomePage.scss'

export default function HomePage() {
  const { user, logout, isAdmin, token } = useAuth()
  const { hasAdminAssociation, associations } = useAssociation()
  const navigate = useNavigate()
  const location = useLocation()
  const message = location.state?.message

  const [joinSlug, setJoinSlug] = useState('')
  const [joinLoading, setJoinLoading] = useState(false)
  const [joinError, setJoinError] = useState('')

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
      navigate('/', { state: { message: 'Solicitud enviada. El administrador la revisará y te notificará.' }, replace: true })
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
          <Link to="/admin" className="home-admin-link">
            {hasAdminAssociation ? 'Panel de administración' : 'Crear mi asociación'}
          </Link>
          <span className="home-role">{isAdmin ? 'Admin' : 'Usuario'}</span>
          <span className="home-email">{user?.email}</span>
          <button onClick={handleLogout} className="home-logout">
            Cerrar sesión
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
          Hola, <strong>{user?.name}</strong>
        </p>
        {user?.phone && (
          <p className="home-phone">Teléfono: {user.phone}</p>
        )}

        {associations?.length === 0 && (
          <div className="home-join-section">
            <h3>¿Quieres unirte a una asociación?</h3>
            <p>Introduce el código que te haya dado el administrador para solicitar el acceso.</p>
            <form onSubmit={handleJoinRequest} className="home-join-form">
              <input
                type="text"
                value={joinSlug}
                onChange={(e) => setJoinSlug(e.target.value.toLowerCase().replace(/\s/g, '-'))}
                placeholder="ej: banda-municipal-valencia"
                className="home-join-input"
              />
              <button type="submit" disabled={joinLoading} className="home-join-btn">
                {joinLoading ? 'Enviando...' : 'Solicitar unirme'}
              </button>
            </form>
            {joinError && <p className="home-join-error">{joinError}</p>}
          </div>
        )}
      </main>
    </div>
  )
}
