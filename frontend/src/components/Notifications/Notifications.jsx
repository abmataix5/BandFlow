import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { HiBell } from 'react-icons/hi'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import { fetchJoinRequests } from '../../services/associations/associationService'
import './Notifications.scss'

export default function Notifications() {
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const [pending, setPending] = useState([])
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!currentAssociation || currentAssociation.role !== 'admin' || !token) return
    fetchJoinRequests(token, currentAssociation.slug)
      .then(setPending)
      .catch(() => setPending([]))
  }, [currentAssociation?.id, currentAssociation?.slug, token])

  const formatDate = (str) => {
    try {
      const d = new Date(str)
      const now = new Date()
      const diff = now - d
      if (diff < 60000) return 'Ahora'
      if (diff < 3600000) return `Hace ${Math.floor(diff / 60000)} min`
      if (diff < 86400000) return `Hace ${Math.floor(diff / 3600000)} h`
      return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
    } catch {
      return ''
    }
  }

  return (
    <div
      className="notifications"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <Link to="/admin/solicitudes" className="notifications-bell" aria-label="Notificaciones">
        <HiBell />
        {pending.length > 0 && (
          <span className="notifications-badge">{pending.length > 9 ? '9+' : pending.length}</span>
        )}
      </Link>

      {open && (
        <div className="notifications-dropdown">
          <div className="notifications-header">
            <span>Notificaciones</span>
            <Link to="/admin/solicitudes" className="notifications-all" onClick={() => setOpen(false)}>
              Ver todas las solicitudes
            </Link>
          </div>
          {pending.length === 0 ? (
            <p className="notifications-empty">No hay nuevas solicitudes de entrada</p>
          ) : (
            <ul className="notifications-list">
              {pending.slice(0, 5).map((req) => (
                <li key={req.id} className="notifications-item">
                  <Link
                    to="/admin/solicitudes"
                    className="notifications-item-link"
                    onClick={() => setOpen(false)}
                  >
                    <strong>{req.user?.name}</strong> solicita unirse a la asociación
                    <span className="notifications-item-time">{formatDate(req.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
