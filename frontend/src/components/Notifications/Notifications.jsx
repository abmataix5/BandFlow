import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import i18n from '../../i18n/i18n'
import { HiBell } from 'react-icons/hi'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import { fetchJoinRequests } from '../../services/associations/associationService'
import './Notifications.scss'

export default function Notifications() {
  const { t } = useTranslation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const [pending, setPending] = useState([])
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!currentAssociation || !['admin', 'owner'].includes(currentAssociation.role) || !token) return
    fetchJoinRequests(token, currentAssociation.slug)
      .then(setPending)
      .catch(() => setPending([]))
  }, [currentAssociation?.id, currentAssociation?.slug, token])

  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [open])

  const formatDate = (str) => {
    try {
      const d = new Date(str)
      const now = new Date()
      const diff = now - d
      if (diff < 60000) return t('notifications.now')
      if (diff < 3600000) return t('notifications.minutesAgo', { count: Math.floor(diff / 60000) })
      if (diff < 86400000) return t('notifications.hoursAgo', { count: Math.floor(diff / 3600000) })
      return d.toLocaleDateString(i18n.language === 'ca' ? 'ca-ES' : i18n.language === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short' })
    } catch {
      return ''
    }
  }

  return (
    <div ref={containerRef} className="notifications">
      <button
        type="button"
        className="notifications-bell"
        onClick={() => setOpen((o) => !o)}
        aria-label="Notificaciones"
        aria-expanded={open}
      >
        <HiBell />
        {pending.length > 0 && (
          <span className="notifications-badge">{pending.length > 9 ? '9+' : pending.length}</span>
        )}
      </button>

      {open && (
        <div className="notifications-dropdown">
          <div className="notifications-header">
            <span>{t('notifications.title')}</span>
            <Link to="/admin/solicitudes" className="notifications-all" onClick={() => setOpen(false)}>
              {t('notifications.viewAll')}
            </Link>
          </div>
          {pending.length === 0 ? (
            <p className="notifications-empty">{t('notifications.empty')}</p>
          ) : (
            <ul className="notifications-list">
              {pending.slice(0, 5).map((req) => (
                <li key={req.id} className="notifications-item">
                  <Link
                    to="/admin/solicitudes"
                    className="notifications-item-link"
                    onClick={() => setOpen(false)}
                  >
                    <><strong>{req.user?.name}</strong> {t('notifications.requestJoin')}</>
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
