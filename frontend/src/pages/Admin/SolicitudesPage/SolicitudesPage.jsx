import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconCheck, IconClipboard, IconClose } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useFlashMessage, useQuery } from '../../../hooks'
import {
  fetchJoinRequests,
  acceptJoinRequest,
  rejectJoinRequest,
} from '../../../services/associations/associationService'
import { getIntlLocale } from '../../../utils/date'
import { getInitials } from '../../../utils/text'
import './SolicitudesPage.scss'

const TABS = { pending: 'pending', history: 'history' }
const NO_REQUESTS = []

const STATUS_BADGES = {
  accepted: 'fb-badge--success',
  rejected: 'fb-badge--danger',
  pending: 'fb-badge--warning',
}

export default function SolicitudesPage() {
  const { t, i18n } = useTranslation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const [tab, setTab] = useState(TABS.pending)
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [successMsg, notifySuccess] = useFlashMessage()

  const slug = currentAssociation?.slug ?? null
  const scope = tab === TABS.history ? 'all' : 'pending'

  const query = useQuery(
    slug && token ? `${slug}:${scope}` : null,
    (signal) => fetchJoinRequests(token, slug, scope, { signal }),
    NO_REQUESTS,
  )

  // Mientras se cambia de pestaña no se muestran filas de la otra.
  const requests = query.loading
    ? NO_REQUESTS
    : query.data.filter((request) => (tab === TABS.pending ? request.status === 'pending' : request.status !== 'pending'))

  const resolve = async (request, action) => {
    if (!token || !slug) return
    setActionError('')
    setBusyId(request.id)
    try {
      if (action === 'accept') {
        await acceptJoinRequest(token, slug, request.id)
        notifySuccess(t('requestsPage.acceptedMsg', { name: request.user?.name }))
      } else {
        await rejectJoinRequest(token, slug, request.id)
        notifySuccess(t('requestsPage.rejectedMsg'))
      }
      query.reload()
    } catch (err) {
      setActionError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const formatDate = (isoDate) => {
    const date = new Date(isoDate)
    if (Number.isNaN(date.getTime())) return ''
    return date.toLocaleDateString(getIntlLocale(i18n.language), {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const error = actionError || query.error
  const isPendingTab = tab === TABS.pending

  return (
    <div className="solicitudes-page">
      <div className="solicitudes-tabs" role="tablist">
        {[
          [TABS.pending, t('requestsPage.tabPending')],
          [TABS.history, t('requestsPage.tabHistory')],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`solicitudes-tab ${tab === key ? 'solicitudes-tab--active' : ''}`}
            onClick={() => setTab(key)}
          >
            {label}
            {key === TABS.pending && isPendingTab && requests.length > 0 && (
              <span className="solicitudes-badge">{requests.length}</span>
            )}
          </button>
        ))}
      </div>

      {successMsg && (
        <div className="solicitudes-alert solicitudes-alert--success" role="status">
          {successMsg}
        </div>
      )}
      {error && (
        <div className="solicitudes-alert solicitudes-alert--error" role="alert">
          {error}
        </div>
      )}

      {query.loading ? (
        <p className="solicitudes-muted">{t('common.loading')}</p>
      ) : requests.length === 0 ? (
        <div className="solicitudes-empty">
          <span className="solicitudes-empty-icon" aria-hidden>
            <IconClipboard />
          </span>
          <h2>{t(isPendingTab ? 'requestsPage.emptyPendingTitle' : 'requestsPage.emptyHistoryTitle')}</h2>
          <p>{t(isPendingTab ? 'requestsPage.emptyPendingDesc' : 'requestsPage.emptyHistoryDesc')}</p>
        </div>
      ) : (
        <ul className="solicitudes-list">
          {requests.map((request) => (
            <li key={request.id} className="solicitudes-item">
              <span className="solicitudes-avatar" aria-hidden>
                {getInitials(request.user?.name) || '?'}
              </span>
              <div className="solicitudes-item-info">
                <strong>{request.user?.name}</strong>
                <span>{request.user?.email}</span>
                <span className="solicitudes-item-date">
                  {t('requestsPage.requestedOn', { date: formatDate(request.created_at) })}
                </span>
              </div>
              {request.status === 'pending' ? (
                <div className="solicitudes-item-actions">
                  <button
                    type="button"
                    className="fb-btn fb-btn--secondary fb-btn--sm"
                    disabled={busyId === request.id}
                    onClick={() => resolve(request, 'reject')}
                  >
                    <IconClose />
                    {t('requestsPage.reject')}
                  </button>
                  <button
                    type="button"
                    className="fb-btn fb-btn--primary fb-btn--sm"
                    disabled={busyId === request.id}
                    onClick={() => resolve(request, 'accept')}
                  >
                    <IconCheck />
                    {t('requestsPage.accept')}
                  </button>
                </div>
              ) : (
                <span className={`fb-badge ${STATUS_BADGES[request.status] || ''}`}>
                  {t(`requestsPage.${request.status}`)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
