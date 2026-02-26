import { useState, useEffect } from 'react'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import {
  fetchJoinRequests,
  acceptJoinRequest,
  rejectJoinRequest,
} from '../../../services/associations/associationService'
import './SolicitudesPage.scss'

const TABS = { pending: 'pending', history: 'history' }

export default function SolicitudesPage() {
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const [tab, setTab] = useState(TABS.pending)
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const loadRequests = () => {
    if (!currentAssociation || !token) return
    setLoading(true)
    setError('')
    fetchJoinRequests(token, currentAssociation.slug, tab === TABS.history ? 'all' : 'pending')
      .then(setRequests)
      .catch((err) => {
        setError(err.message)
        setRequests([])
      })
      .finally(() => setLoading(false))
  }

  useEffect(loadRequests, [currentAssociation?.id, currentAssociation?.slug, token, tab])

  const handleAccept = async (requestId) => {
    if (!token || !currentAssociation) return
    setError('')
    try {
      await acceptJoinRequest(token, currentAssociation.slug, requestId)
      setRequests((prev) => prev.filter((r) => r.id !== requestId))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleReject = async (requestId) => {
    if (!token || !currentAssociation) return
    setError('')
    try {
      await rejectJoinRequest(token, currentAssociation.slug, requestId)
      setRequests((prev) => prev.filter((r) => r.id !== requestId))
    } catch (err) {
      setError(err.message)
    }
  }

  const pendingRequests = requests.filter((r) => r.status === 'pending')
  const historyRequests = requests.filter((r) => r.status !== 'pending')
  const displayRequests = tab === TABS.pending ? pendingRequests : historyRequests

  const formatDate = (str) => {
    try {
      const d = new Date(str)
      return d.toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return str
    }
  }

  return (
    <div className="solicitudes-page">
      <h1>Solicitudes de entrada</h1>
      <p className="solicitudes-desc">
        Revisa y acepta o rechaza las solicitudes de usuarios que quieren unirse a la asociación.
      </p>

      <div className="solicitudes-tabs">
        <button
          type="button"
          className={`solicitudes-tab ${tab === TABS.pending ? 'solicitudes-tab--active' : ''}`}
          onClick={() => setTab(TABS.pending)}
        >
          Pendientes {pendingRequests.length > 0 && (
            <span className="solicitudes-badge">{pendingRequests.length}</span>
          )}
        </button>
        <button
          type="button"
          className={`solicitudes-tab ${tab === TABS.history ? 'solicitudes-tab--active' : ''}`}
          onClick={() => setTab(TABS.history)}
        >
          Historial
        </button>
      </div>

      {error && <div className="solicitudes-error">{error}</div>}

      {loading ? (
        <p className="solicitudes-muted">Cargando...</p>
      ) : displayRequests.length === 0 ? (
        <p className="solicitudes-muted">
          {tab === TABS.pending ? 'No hay solicitudes pendientes de revisar.' : 'No hay solicitudes en el historial.'}
        </p>
      ) : (
        <ul className="solicitudes-list">
          {displayRequests.map((req) => (
            <li key={req.id} className={`solicitudes-item solicitudes-item--${req.status}`}>
              <div className="solicitudes-item-info">
                <strong>{req.user?.name}</strong>
                <span>{req.user?.email}</span>
                <span className="solicitudes-item-date">{formatDate(req.created_at)}</span>
                {req.status !== 'pending' && (
                  <span className={`solicitudes-status solicitudes-status--${req.status}`}>
                    {req.status === 'accepted' ? 'Aceptada' : 'Rechazada'}
                  </span>
                )}
              </div>
              {req.status === 'pending' && (
                <div className="solicitudes-item-actions">
                  <button
                    type="button"
                    className="solicitudes-btn solicitudes-btn--accept"
                    onClick={() => handleAccept(req.id)}
                  >
                    Aceptar
                  </button>
                  <button
                    type="button"
                    className="solicitudes-btn solicitudes-btn--reject"
                    onClick={() => handleReject(req.id)}
                  >
                    Rechazar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
