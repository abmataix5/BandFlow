import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { HiArrowLeft, HiClipboardList } from 'react-icons/hi'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { fetchEvent, updateAttendance } from '../../../services/events/eventService'
import './PasarListaPage.scss'

export default function PasarListaPage() {
  const { eventId } = useParams()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()

  const [event, setEvent] = useState(null)
  const [attendance, setAttendance] = useState({})
  const [notas, setNotas] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const saveTimeoutRef = useRef(null)
  const checkAllRef = useRef(null)
  const stateRef = useRef({ attendance: {}, notas: {} })
  stateRef.current = { attendance, notas }

  useEffect(() => {
    if (!token || !currentAssociation?.slug || !eventId) return
    setLoading(true)
    setError('')
    fetchEvent(token, currentAssociation.slug, eventId)
      .then((ev) => {
        setEvent(ev)
        const attMap = {}
        const notasMap = {}
        ;(ev?.members || []).forEach((m) => {
          attMap[m.id] = m.asistio === true || m.asistio === 1
          notasMap[m.id] = m.notas || ''
        })
        setAttendance(attMap)
        setNotas(notasMap)
      })
      .catch((err) => {
        setError(err.message)
        setEvent(null)
      })
      .finally(() => setLoading(false))
  }, [token, currentAssociation?.slug, eventId])

  const saveToApi = async (nextAttendance, nextNotas) => {
    if (!token || !currentAssociation?.slug || !event) return
    setSaving(true)
    setError('')
    try {
      const members = Object.keys(nextAttendance).map((id) => ({
        id: Number(id),
        asistio: Boolean(nextAttendance[id]),
        notas: (nextNotas[id] || '').trim() || null,
      }))
      const updated = await updateAttendance(token, currentAssociation.slug, event.id, members)
      setEvent(updated)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const scheduleSave = (nextAttendance, nextNotas) => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
    const att = nextAttendance ?? stateRef.current.attendance
    const nts = nextNotas ?? stateRef.current.notas
    saveTimeoutRef.current = setTimeout(() => {
      saveToApi(att, nts)
    }, 400)
  }

  const toggleMember = (memberId) => {
    setAttendance((prev) => {
      const next = { ...prev, [memberId]: !prev[memberId] }
      scheduleSave(next, stateRef.current.notas)
      return next
    })
  }

  const checkAll = (value) => {
    const next = {}
    sortedMembers.forEach((m) => { next[m.id] = value })
    setAttendance(next)
    scheduleSave(next, stateRef.current.notas)
  }

  const updateNota = (memberId, value) => {
    setNotas((prev) => {
      const next = { ...prev, [memberId]: value }
      scheduleSave(stateRef.current.attendance, next)
      return next
    })
  }

  useEffect(() => () => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
  }, [])

  const members = event?.members || []
  const sortedMembers = [...members].sort((a, b) =>
    (a.name || '').localeCompare(b.name || '')
  )
  const half = Math.ceil(sortedMembers.length / 2)
  const leftMembers = sortedMembers.slice(0, half)
  const rightMembers = sortedMembers.slice(half)
  const presentCount = sortedMembers.filter((m) => attendance[m.id] === true).length

  useEffect(() => {
    if (checkAllRef.current) {
      checkAllRef.current.indeterminate = presentCount > 0 && presentCount < sortedMembers.length
    }
  }, [presentCount, sortedMembers.length])

  if (loading) {
    return (
      <div className="pasar-lista-page">
        <div className="pasar-lista-loading">{t('common.loading')}</div>
      </div>
    )
  }

  if (error && !event) {
    return (
      <div className="pasar-lista-page">
        <div className="pasar-lista-error">{error}</div>
        <button type="button" className="pasar-lista-back" onClick={() => navigate('/admin/eventos')}>
          <HiArrowLeft /> {t('eventsPage.backToEvents')}
        </button>
      </div>
    )
  }

  if (members.length === 0) {
    return (
      <div className="pasar-lista-page">
        <header className="pasar-lista-header">
          <button
            type="button"
            className="pasar-lista-back"
            onClick={() => navigate('/admin/eventos')}
            aria-label={t('eventsPage.backToEvents')}
          >
            <HiArrowLeft aria-hidden />
            <span>{t('eventsPage.backToEvents')}</span>
          </button>
          <h1 className="pasar-lista-title">
            {t('eventsPage.rollCall')}: {event?.nombre}
          </h1>
        </header>
        <div className="pasar-lista-empty">
          <HiClipboardList aria-hidden />
          <p>{t('eventsPage.rollCallEmpty')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="pasar-lista-page">
      <header className="pasar-lista-header">
        <button
          type="button"
          className="pasar-lista-back"
          onClick={() => navigate('/admin/eventos')}
          aria-label={t('eventsPage.backToEvents')}
        >
          <HiArrowLeft aria-hidden />
          <span>{t('eventsPage.backToEvents')}</span>
        </button>
        <h1 className="pasar-lista-title">
          {t('eventsPage.rollCall')}: {event?.nombre}
        </h1>
        {saving && <span className="pasar-lista-saving">{t('common.saving')}</span>}
      </header>

      <div className="pasar-lista-summary">
        <span className="pasar-lista-count">
          {presentCount} / {sortedMembers.length} {t('eventsPage.present')}
        </span>
        <label className="pasar-lista-check-all">
          <input
            ref={checkAllRef}
            type="checkbox"
            checked={presentCount === sortedMembers.length}
            onChange={(e) => checkAll(e.target.checked)}
          />
          <span>{t('eventsPage.rollCallCheckAll')}</span>
        </label>
      </div>

      {error && <div className="pasar-lista-error">{error}</div>}

      <div className="pasar-lista-grid">
        <div className="pasar-lista-card">
          <table className="pasar-lista-table">
            <thead>
              <tr>
                <th>{t('membersPage.name')}</th>
                <th className="pasar-lista-th-check">{t('eventsPage.rollCallPresent')}</th>
                <th>{t('eventsPage.rollCallNote')}</th>
              </tr>
            </thead>
            <tbody>
              {leftMembers.map((m) => (
                <tr key={m.id} className={attendance[m.id] ? 'is-present' : ''}>
                  <td className="pasar-lista-name">{m.name}</td>
                  <td className="pasar-lista-td-check">
                    <label className="pasar-lista-check">
                      <input
                        type="checkbox"
                        checked={attendance[m.id] === true}
                        onChange={() => toggleMember(m.id)}
                      />
                    </label>
                  </td>
                  <td>
                    <input
                      type="text"
                      className="pasar-lista-nota"
                      placeholder={t('eventsPage.rollCallNotePlaceholder')}
                      value={notas[m.id] || ''}
                      onChange={(e) => updateNota(m.id, e.target.value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pasar-lista-card">
          <table className="pasar-lista-table">
            <thead>
              <tr>
                <th>{t('membersPage.name')}</th>
                <th className="pasar-lista-th-check">{t('eventsPage.rollCallPresent')}</th>
                <th>{t('eventsPage.rollCallNote')}</th>
              </tr>
            </thead>
            <tbody>
              {rightMembers.map((m) => (
                <tr key={m.id} className={attendance[m.id] ? 'is-present' : ''}>
                  <td className="pasar-lista-name">{m.name}</td>
                  <td className="pasar-lista-td-check">
                    <label className="pasar-lista-check">
                      <input
                        type="checkbox"
                        checked={attendance[m.id] === true}
                        onChange={() => toggleMember(m.id)}
                      />
                    </label>
                  </td>
                  <td>
                    <input
                      type="text"
                      className="pasar-lista-nota"
                      placeholder={t('eventsPage.rollCallNotePlaceholder')}
                      value={notas[m.id] || ''}
                      onChange={(e) => updateNota(m.id, e.target.value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
