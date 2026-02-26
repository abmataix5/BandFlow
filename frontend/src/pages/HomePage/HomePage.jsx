import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useAssociation } from '../../contexts/AssociationContext'
import './HomePage.scss'

export default function HomePage() {
  const { user, logout, isAdmin } = useAuth()
  const { hasAdminAssociation } = useAssociation()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/auth')
  }

  return (
    <div className="home-page">
      <header className="home-header">
        <h1>FlowBand</h1>
        <div className="home-user">
          <Link to="/admin" className="home-admin-link">
            {hasAdminAssociation ? 'Ir al panel admin' : 'Crear asociación'}
          </Link>
          <span className="home-role">{isAdmin ? 'Admin' : 'Usuario'}</span>
          <span className="home-email">{user?.email}</span>
          <button onClick={handleLogout} className="home-logout">
            Cerrar sesión
          </button>
        </div>
      </header>
      <main className="home-main">
        <p className="home-welcome">
          Hola, <strong>{user?.name}</strong>
        </p>
        {user?.phone && (
          <p className="home-phone">Teléfono: {user.phone}</p>
        )}
      </main>
    </div>
  )
}
