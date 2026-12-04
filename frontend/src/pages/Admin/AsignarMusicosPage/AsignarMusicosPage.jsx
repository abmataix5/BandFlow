import { useState, useEffect, useMemo, useRef } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconArrowLeft } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useBackNavigation } from '../../../hooks/useBackNavigation'
import { fetchEvent, updateEvent } from '../../../services/events/eventService'
import { fetchMembers } from '../../../services/associations/associationService'
import SmartConvocation from './SmartConvocation'
import './AsignarMusicosPage.scss'

const LEVEL_VALUE = { amateur: 1, amateur_plus: 2, profesional: 3, professional: 3 }

const INSTRUMENT_ORDER = [
  'Timbales', 'Caja', 'Bombo', 'Platillos', 'Xilófono', 'Marimba',
  'Tuba', 'Bombardino', 'Trompa', 'Trombón tenor', 'Trombón bajo', 'Trompeta',
  'Saxofón alto', 'Saxofón tenor', 'Clarinete', 'Flauta', 'Oboe',
]

function getInstrumentSortIndex(name) {
  const i = INSTRUMENT_ORDER.indexOf(name)
  return i >= 0 ? i : 999
}

const RATING_THRESHOLDS = [
  { max: 1.25, key: 'ratingVeryBad', emoji: '😞' },
  { max: 1.75, key: 'ratingBad', emoji: '😐' },
  { max: 2.5, key: 'ratingGood', emoji: '🙂' },
  { max: 3.5, key: 'ratingVeryGood', emoji: '😄' },
]

function getLevelValue(level) {
  return LEVEL_VALUE[level] ?? 1
}

function getLevelLabel(level, t) {
  if (level === 'amateur') return t('membersPage.levelAmateur')
  if (level === 'amateur_plus') return t('membersPage.levelAmateurPlus')
  if (level === 'profesional' || level === 'professional') return t('membersPage.levelProfesional')
  return level || '—'
}

function getRating(average, t) {
  for (const { max, key, emoji } of RATING_THRESHOLDS) {
    if (average <= max) return { label: t(`eventsPage.${key}`), emoji }
  }
  return { label: t('eventsPage.ratingVeryGood'), emoji: '😄' }
}

function getPrimaryInstrument(member) {
  const instruments = member.instruments || []
  const primary = instruments.find((i) => i.is_primary) || instruments[0]
  return primary?.name || '—'
}

function instrumentToSlug(name) {
  if (!name || name === '—') return 'otros'
  return name
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '') || 'otros'
}

function getPrimaryInstrumentSlug(member) {
  return instrumentToSlug(getPrimaryInstrument(member))
}

function getFullName(m) {
  if (m.first_name && m.last_name) return `${m.first_name} ${m.last_name}`.trim()
  return m.name || '—'
}

export default function AsignarMusicosPage() {
  const { eventId } = useParams()
  const { t } = useTranslation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()

  const [event, setEvent] = useState(null)
  // Sin historial (enlace directo o recarga) se vuelve a la sección del tipo de evento.
  const goBack = useBackNavigation(event?.tipo === 'calle' ? '/admin/eventos/calle' : '/admin/eventos/conciertos-ensayos')
  const [allMembers, setAllMembers] = useState([])
  const [assignedIds, setAssignedIds] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const saveTimeoutRef = useRef(null)

  useEffect(() => {
    if (!token || !currentAssociation?.slug || !eventId) return
    setLoading(true)
    setError('')
    Promise.all([
      fetchEvent(token, currentAssociation.slug, eventId),
      fetchMembers(token, currentAssociation.slug, { per_page: 'all' }),
    ])
      .then(([ev, { members }]) => {
        setEvent(ev)
        setAllMembers(members || [])
        setAssignedIds(new Set((ev?.members || []).map((m) => m.id)))
      })
      .catch((err) => {
        setError(err.message)
        setEvent(null)
        setAllMembers([])
      })
      .finally(() => setLoading(false))
  }, [token, currentAssociation?.slug, eventId])

  const saveToApi = async (ids, prevIds) => {
    if (!token || !currentAssociation?.slug || !event) return
    setSaving(true)
    setError('')
    try {
      // Solo los ids: el servidor conserva la respuesta de quien ya estaba convocado
      // y deja como «pendiente» a los nuevos.
      const members = Array.from(ids).map((id) => ({ id }))
      await updateEvent(token, currentAssociation.slug, event.id, { members })
    } catch (err) {
      setError(err.message)
      setAssignedIds(prevIds)
    } finally {
      setSaving(false)
    }
  }

  const toggleMember = (memberId) => {
    const prev = new Set(assignedIds)
    const next = new Set(assignedIds)
    if (next.has(memberId)) next.delete(memberId)
    else next.add(memberId)
    setAssignedIds(next)
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
    saveTimeoutRef.current = setTimeout(() => saveToApi(next, prev), 400)
  }

  useEffect(() => () => { if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current) }, [])

  /** Aplica la propuesta de la convocatoria inteligente: añadir o sustituir. */
  const applyProposal = (ids, mode) => {
    if (mode === 'replace' && !window.confirm(t('convocation.replaceConfirm'))) return
    const prev = new Set(assignedIds)
    const next = mode === 'replace' ? new Set(ids) : new Set([...assignedIds, ...ids])
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
    setAssignedIds(next)
    saveToApi(next, prev)
  }

  const sortedMembers = useMemo(() => {
    return [...(allMembers || [])].sort((a, b) => {
      const instA = getPrimaryInstrument(a)
      const instB = getPrimaryInstrument(b)
      const orderA = getInstrumentSortIndex(instA)
      const orderB = getInstrumentSortIndex(instB)
      if (orderA !== orderB) return orderA - orderB
      if (instA !== instB) return instA.localeCompare(instB)
      const sinceA = a.membership_since || ''
      const sinceB = b.membership_since || ''
      if (sinceA && !sinceB) return -1
      if (!sinceA && sinceB) return 1
      if (sinceA && sinceB && sinceA !== sinceB) return sinceA.localeCompare(sinceB)
      return (a.name || '').localeCompare(b.name || '')
    })
  }, [allMembers])

  const assignedMembers = useMemo(
    () => allMembers.filter((m) => assignedIds.has(m.id)),
    [allMembers, assignedIds]
  )

  const levelAverage = useMemo(() => {
    if (assignedMembers.length === 0) return 0
    const sum = assignedMembers.reduce((acc, m) => acc + getLevelValue(m.level), 0)
    return sum / assignedMembers.length
  }, [assignedMembers])

  const rating = useMemo(() => getRating(levelAverage, t), [levelAverage, t])

  const half = Math.ceil(sortedMembers.length / 2)
  const leftMembers = sortedMembers.slice(0, half)
  const rightMembers = sortedMembers.slice(half)
  // Respuesta de cada convocado (para ver de un vistazo quién no puede ir).
  const responses = Object.fromEntries((event?.members || []).map((m) => [m.id, m]))

  const renderTableBody = (members) =>
    members.map((m) => (
      <tr key={m.id} className={`${assignedIds.has(m.id) ? 'is-selected' : ''} ${responses[m.id]?.estado === 'rechazado' ? 'is-declined' : ''}`}>
        <td>
          {getFullName(m)}
          {responses[m.id]?.estado === 'rechazado' && (
            <span className="asignar-musicos-declined" title={responses[m.id].motivo || undefined}>
              {t('eventsPage.rollCallDeclined')}{responses[m.id].motivo ? `: ${responses[m.id].motivo}` : ''}
            </span>
          )}
        </td>
        <td className={`asignar-musicos-instrument asignar-musicos-instrument--${getPrimaryInstrumentSlug(m)}`}>
          {getPrimaryInstrument(m)}
        </td>
        <td>{getLevelLabel(m.level, t)}</td>
        <td className="asignar-musicos-td-check">
          <label className="asignar-musicos-check">
            <input
              type="checkbox"
              checked={assignedIds.has(m.id)}
              onChange={() => toggleMember(m.id)}
            />
          </label>
        </td>
      </tr>
    ))

  if (loading) {
    return (
      <div className="asignar-musicos-page">
        <div className="asignar-musicos-loading">{t('common.loading')}</div>
      </div>
    )
  }

  if (error && !event) {
    return (
      <div className="asignar-musicos-page">
        <div className="asignar-musicos-error">{error}</div>
        <button type="button" className="asignar-musicos-back" onClick={goBack}>
          <IconArrowLeft /> {t('eventsPage.backToEvents')}
        </button>
      </div>
    )
  }

  return (
    <div className="asignar-musicos-page">
      <header className="asignar-musicos-header">
        <button
          type="button"
          className="asignar-musicos-back"
          onClick={goBack}
          aria-label={t('eventsPage.backToEvents')}
        >
          <IconArrowLeft aria-hidden />
          <span>{t('eventsPage.backToEvents')}</span>
        </button>
        <h1 className="asignar-musicos-title">
          {t('eventsPage.assignMusicians')}: {event?.nombre}
        </h1>
        {saving && <span className="asignar-musicos-saving">{t('common.saving')}</span>}
      </header>

      <div className="asignar-musicos-summary">
        <span className="asignar-musicos-count">
          {assignedMembers.length} {t('eventsPage.musiciansSelected')}
        </span>
        {assignedMembers.length > 0 && (
          <span className={`asignar-musicos-rating asignar-musicos-rating--${levelAverage <= 1.25 ? 'very-bad' : levelAverage <= 1.75 ? 'bad' : levelAverage <= 2.5 ? 'good' : 'very-good'}`}>
            <span className="asignar-musicos-rating-emoji">{rating.emoji}</span>
            <span className="asignar-musicos-rating-label">{rating.label}</span>
          </span>
        )}
      </div>

      {error && <div className="asignar-musicos-error">{error}</div>}

      {event && <SmartConvocation token={token} slug={currentAssociation?.slug} event={event} onApply={applyProposal} />}

      <div className="asignar-musicos-table-wrap">
        <div className="asignar-musicos-table-grid">
          <div className="asignar-musicos-card">
            <table className="asignar-musicos-table">
              <thead>
                <tr>
                  <th>{t('membersPage.name')}</th>
                  <th>{t('eventsPage.tableInstrument')}</th>
                  <th>{t('eventsPage.tableLevel')}</th>
                  <th className="asignar-musicos-th-check">{t('eventsPage.tableSelect')}</th>
                </tr>
              </thead>
              <tbody>{renderTableBody(leftMembers)}</tbody>
            </table>
          </div>
          <div className="asignar-musicos-card">
            <table className="asignar-musicos-table">
              <thead>
                <tr>
                  <th>{t('membersPage.name')}</th>
                  <th>{t('eventsPage.tableInstrument')}</th>
                  <th>{t('eventsPage.tableLevel')}</th>
                  <th className="asignar-musicos-th-check">{t('eventsPage.tableSelect')}</th>
                </tr>
              </thead>
              <tbody>{renderTableBody(rightMembers)}</tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
