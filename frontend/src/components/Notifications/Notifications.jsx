import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconBell, IconCheck, IconClose, IconUserAdd } from '../icons'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import { fetchJoinRequests, fetchNotices, resolveNotice } from '../../services/associations/associationService'
import { canManage } from '../../utils/roles'
import { getIntlLocale } from '../../utils/date'
import './Notifications.scss'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const EMPTY = []
// Se refresca de vez en cuando para que las bajas lleguen sin recargar.
const REFRESH_MS = 60_000

export default function Notifications() {
  const { t, i18n } = useTranslation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const [result, setResult] = useState({ slug: null, requests: EMPTY, notices: EMPTY })
  const [open, setOpen] = useState(false)
  const [openedAt, setOpenedAt] = useState(0)
  const [resolving, setResolving] = useState(null)
  const containerRef = useRef(null)

  const slug = canManage(currentAssociation) ? currentAssociation.slug : null
  // Lo cargado para otra asociación no se muestra.
  const pending = result.slug === slug ? result.requests : EMPTY
  const notices = result.slug === slug ? result.notices : EMPTY
  const total = pending.length + notices.length

  useEffect(() => {
    if (!slug || !token) return undefined

    let controller = null
    const load = () => {
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      Promise.all([
        fetchJoinRequests(token, slug, 'pending', { signal }).catch((e) => (e.name === 'AbortError' ? Promise.reject(e) : EMPTY)),
        fetchNotices(token, slug, { signal }).catch((e) => (e.name === 'AbortError' ? Promise.reject(e) : EMPTY)),
      ])
        .then(([requests, loadedNotices]) => setResult({ slug, requests, notices: loadedNotices }))
        .catch(() => {})
    }

    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => {
      clearInterval(timer)
      controller?.abort()
    }
  }, [slug, token])

  const markDone = async (notice) => {
    setResolving(notice.id)
    try {
      await resolveNotice(token, slug, notice.id)
      setResult((prev) => ({ ...prev, notices: prev.notices.filter((n) => n.id !== notice.id) }))
    } catch {
      // Si falla, el aviso sigue en la lista y se puede reintentar.
    } finally {
      setResolving(null)
    }
  }

  useEffect(() => {
    if (!open) return undefined

    const handlePointer = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    const handleKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const toggle = () => {
    setOpenedAt(Date.now())
    setOpen((isOpen) => !isOpen)
  }

  const formatWhen = (isoDate) => {
    const date = new Date(isoDate)
    if (Number.isNaN(date.getTime())) return ''

    const elapsed = openedAt - date.getTime()
    if (elapsed < MINUTE) return t('notifications.now')
    if (elapsed < HOUR) return t('notifications.minutesAgo', { count: Math.floor(elapsed / MINUTE) })
    if (elapsed < DAY) return t('notifications.hoursAgo', { count: Math.floor(elapsed / HOUR) })
    return date.toLocaleDateString(getIntlLocale(i18n.language), { day: 'numeric', month: 'short' })
  }

  return (
    <div ref={containerRef} className="notifications">
      <button
        type="button"
        className="notifications-bell"
        onClick={toggle}
        aria-label={t('notifications.label')}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <IconBell />
        {total > 0 && (
          <span className={`notifications-badge ${notices.length > 0 ? 'notifications-badge--alert' : ''}`}>{total > 9 ? '9+' : total}</span>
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
          {notices.length > 0 && (
            <ul className="notifications-list" aria-label={t('notifications.declinesTitle')}>
              {notices.slice(0, 8).map((notice) => (
                <li key={notice.id} className="notifications-item notifications-item--notice">
                  <div className="notifications-item-link">
                    <span className="notifications-item-icon notifications-item-icon--alert" aria-hidden>
                      <IconClose />
                    </span>
                    <span className="notifications-item-body">
                      <span>
                        <strong>{notice.member?.name}</strong>{' '}
                        {t('notifications.cantGo')}{' '}
                        <strong>{notice.event?.nombre}</strong>
                      </span>
                      {notice.member?.instrumento && <span className="notifications-item-time">{notice.member.instrumento}</span>}
                      {notice.message && <span className="notifications-item-quote">«{notice.message}»</span>}
                      <span className="notifications-item-time">{formatWhen(notice.created_at)}</span>
                      <span className="notifications-item-actions">
                        {notice.event && (
                          <Link to={`/admin/eventos/${notice.event.id}/asignar`} className="notifications-action" onClick={() => setOpen(false)}>
                            {t('notifications.manage')}
                          </Link>
                        )}
                        <button
                          type="button"
                          className="notifications-action notifications-action--ghost"
                          onClick={() => markDone(notice)}
                          disabled={resolving === notice.id}
                        >
                          <IconCheck aria-hidden />
                          {t('notifications.markDone')}
                        </button>
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {pending.length === 0 && notices.length === 0 ? (
            <p className="notifications-empty">{t('notifications.empty')}</p>
          ) : pending.length === 0 ? null : (
            <ul className="notifications-list">
              {pending.slice(0, 5).map((request) => (
                <li key={request.id} className="notifications-item">
                  <Link to="/admin/solicitudes" className="notifications-item-link" onClick={() => setOpen(false)}>
                    <span className="notifications-item-icon" aria-hidden>
                      <IconUserAdd />
                    </span>
                    <span className="notifications-item-body">
                      <span>
                        <strong>{request.user?.name}</strong> {t('notifications.requestJoin')}
                      </span>
                      <span className="notifications-item-time">{formatWhen(request.created_at)}</span>
                    </span>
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
