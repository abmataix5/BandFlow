import { useState, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, addMonths, subMonths } from 'date-fns'
import { es, enUS, ca } from 'date-fns/locale'
import { useNavigate } from 'react-router-dom'
import {
  HiCalendar,
  HiLocationMarker,
  HiUserGroup,
  HiPencil,
  HiTrash,
  HiPlus,
  HiUserAdd,
  HiViewList,
  HiClipboardList,
  HiAcademicCap,
  HiCurrencyEuro,
} from 'react-icons/hi'
import { MdDirectionsBus, MdDirectionsCar } from 'react-icons/md'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { fetchEvents, deleteEvent } from '../../../services/events/eventService'
import EventModal from '../../../components/EventModal/EventModal'
import EventPaymentModal from '../../../components/EventPaymentModal/EventPaymentModal'
import './EventosPage.scss'

const LOCALE_MAP = { es, en: enUS, ca }
const TIPO_LABELS = {
  ensayo: 'tipoEnsayo',
  concierto: 'tipoConcierto',
  calle: 'tipoCalle',
  personalizado: 'tipoPersonalizado',
}
const TRANSPORTE_LABELS = { bus: 'transporteBus', coche: 'transporteCoche', sin: 'transporteSin' }
const UNIFORME_LABELS = {
  verano: 'uniformeVerano',
  chaqueta: 'uniformeChaqueta',
  completo: 'uniformeCompleto',
  camiseta: 'uniformeCamiseta',
  personalizado: 'uniformePersonalizado',
}

export default function EventosPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const dateLocale = LOCALE_MAP[i18n.language] || es

  const [events, setEvents] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingEvent, setEditingEvent] = useState(null)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [paymentEvent, setPaymentEvent] = useState(null)
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(15)
  const [viewMode, setViewMode] = useState('list')
  const [listTab, setListTab] = useState('activos')
  const [calendarMonth, setCalendarMonth] = useState(() => new Date())

  const isAdmin = ['admin', 'owner'].includes(currentAssociation?.role)

  const loadEvents = () => {
    if (!currentAssociation || !token) return
    setLoading(true)
    setError('')
    const params = viewMode === 'calendar'
      ? {
          from: format(startOfMonth(calendarMonth), "yyyy-MM-dd'T'00:00:00"),
          to: format(endOfMonth(calendarMonth), "yyyy-MM-dd'T'23:59:59"),
          per_page: 100,
        }
      : listTab === 'activos'
        ? { page, per_page: perPage, filter: 'activos' }
        : { page, per_page: perPage, filter: 'pasados', sort: 'desc' }
    fetchEvents(token, currentAssociation.slug, params)
      .then(({ events: list, pagination: pag }) => {
        setEvents(list || [])
        setPagination(pag || null)
      })
      .catch((err) => {
        setError(err.message)
        setEvents([])
        setPagination(null)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadEvents()
  }, [currentAssociation?.id, currentAssociation?.slug, token, page, perPage, viewMode, listTab, calendarMonth])

  const handleAdd = () => {
    setEditingEvent(null)
    setShowModal(true)
  }

  const handleEdit = (event) => {
    setEditingEvent(event)
    setShowModal(true)
  }

  const handleCloseModal = () => {
    setShowModal(false)
    setEditingEvent(null)
  }

  const handleSuccess = (wasEdit) => {
    setSuccessMsg(wasEdit ? t('eventsPage.updateSuccess') : t('eventsPage.createSuccess'))
    setTimeout(() => setSuccessMsg(''), 3000)
    loadEvents()
  }

  const handleOpenPayment = (event) => {
    setPaymentEvent(event)
    setShowPaymentModal(true)
  }

  const handleClosePaymentModal = () => {
    setShowPaymentModal(false)
    setPaymentEvent(null)
  }

  const handlePaymentSuccess = () => {
    setSuccessMsg(t('eventsPage.updateSuccess'))
    setTimeout(() => setSuccessMsg(''), 3000)
    loadEvents()
    handleClosePaymentModal()
  }

  const handleDelete = async (event) => {
    if (!token || !currentAssociation || !window.confirm(t('eventsPage.deleteConfirm'))) return
    setError('')
    try {
      await deleteEvent(token, currentAssociation.slug, event.id)
      setSuccessMsg(t('eventsPage.deleteSuccess'))
      setTimeout(() => setSuccessMsg(''), 3000)
      loadEvents()
    } catch (err) {
      setError(err.message)
    }
  }

  const formatFecha = (str) => {
    if (!str) return '—'
    try {
      const d = parseISO(str)
      return format(d, "dd MMM yyyy, HH:mm", { locale: dateLocale })
    } catch {
      return str
    }
  }

  const getTipoLabel = (event) => {
    if (event.tipo === 'personalizado' && event.tipo_personalizado) {
      return event.tipo_personalizado
    }
    return t(`eventsPage.${TIPO_LABELS[event.tipo] || 'tipoEnsayo'}`)
  }

  const getUniformeLabel = (event) => {
    if (!event.uniforme) return '—'
    if (event.uniforme === 'personalizado' && event.uniforme_personalizado) {
      return event.uniforme_personalizado
    }
    return t(`eventsPage.${UNIFORME_LABELS[event.uniforme] || ''}`)
  }

  const calendarDays = useMemo(() => {
    const start = startOfMonth(calendarMonth)
    const end = endOfMonth(calendarMonth)
    const days = eachDayOfInterval({ start, end })
    const firstWeekday = start.getDay()
    const pad = Array(firstWeekday).fill(null)
    return [...pad, ...days]
  }, [calendarMonth])

  const eventsByDay = useMemo(() => {
    const map = {}
    events.forEach((ev) => {
      try {
        const d = parseISO(ev.fecha_hora)
        const key = format(d, 'yyyy-MM-dd')
        if (!map[key]) map[key] = []
        map[key].push(ev)
      } catch {
        // skip
      }
    })
    return map
  }, [events])

  const eventsByMonth = useMemo(() => {
    const map = {}
    events.forEach((ev) => {
      try {
        const d = parseISO(ev.fecha_hora)
        const key = format(d, 'yyyy-MM')
        if (!map[key]) map[key] = []
        map[key].push(ev)
      } catch {
        // skip
      }
    })
    const keys = Object.keys(map).sort()
    return {
      keys: listTab === 'pasados' ? keys.reverse() : keys,
      map,
    }
  }, [events, listTab])

  const renderEventCard = (event) => (
    <article key={event.id} className="eventos-card">
      <div className="eventos-card-main">
        <div className="eventos-card-header">
          <h3 className="eventos-card-title">{event.nombre}</h3>
          <span className="eventos-card-tipo">{getTipoLabel(event)}</span>
        </div>
        <div className="eventos-card-meta">
          <span className="eventos-card-date">
            <HiCalendar aria-hidden />
            {formatFecha(event.fecha_hora)}
          </span>
          {event.lugar && (
            <span className="eventos-card-lugar">
              <HiLocationMarker aria-hidden />
              {event.lugar}
            </span>
          )}
        </div>
        {isAdmin && (
          <div className="eventos-card-actions eventos-card-actions--inline">
            <button
              type="button"
              className="eventos-action-btn eventos-action-btn--payment"
              onClick={() => handleOpenPayment(event)}
              title={t('eventsPage.paymentButton')}
              aria-label={t('eventsPage.paymentButton')}
            >
              <HiCurrencyEuro />
            </button>
            <button
              type="button"
              className="eventos-action-btn eventos-action-btn--assign"
              onClick={() => navigate(`/admin/eventos/${event.id}/asignar`)}
              title={t('eventsPage.assignMusicians')}
              aria-label={t('eventsPage.assignMusicians')}
            >
              <HiUserAdd />
            </button>
            <button
              type="button"
              className="eventos-action-btn eventos-action-btn--rollcall"
              onClick={() => navigate(`/admin/eventos/${event.id}/pasar-lista`)}
              title={t('eventsPage.rollCall')}
              aria-label={t('eventsPage.rollCall')}
            >
              <HiClipboardList />
            </button>
            <button
              type="button"
              className="eventos-action-btn eventos-action-btn--edit"
              onClick={() => handleEdit(event)}
              title={t('eventsPage.edit')}
              aria-label={t('eventsPage.edit')}
            >
              <HiPencil />
            </button>
            <button
              type="button"
              className="eventos-action-btn eventos-action-btn--delete"
              onClick={() => handleDelete(event)}
              title={t('eventsPage.delete')}
              aria-label={t('eventsPage.delete')}
            >
              <HiTrash />
            </button>
          </div>
        )}
      </div>
    </article>
  )

  return (
    <div className="eventos-page">
      {error && <div className="eventos-error">{error}</div>}
      {successMsg && <div className="eventos-success">{successMsg}</div>}

      <div className="eventos-toolbar">
        <div className="eventos-view-toggle">
          <button
            type="button"
            className={`eventos-view-btn ${viewMode === 'list' ? 'is-active' : ''}`}
            onClick={() => setViewMode('list')}
            title={t('eventsPage.viewList')}
            aria-label={t('eventsPage.viewList')}
          >
            <HiViewList aria-hidden />
            <span>{t('eventsPage.viewList')}</span>
          </button>
          <button
            type="button"
            className={`eventos-view-btn ${viewMode === 'calendar' ? 'is-active' : ''}`}
            onClick={() => setViewMode('calendar')}
            title={t('eventsPage.viewCalendar')}
            aria-label={t('eventsPage.viewCalendar')}
          >
            <HiCalendar aria-hidden />
            <span>{t('eventsPage.viewCalendar')}</span>
          </button>
        </div>
        {viewMode === 'list' && (
          <div className="eventos-tabs">
            <button
              type="button"
              className={`eventos-tab ${listTab === 'activos' ? 'is-active' : ''}`}
              onClick={() => { setListTab('activos'); setPage(1) }}
            >
              {t('eventsPage.tabActive')}
            </button>
            <button
              type="button"
              className={`eventos-tab ${listTab === 'pasados' ? 'is-active' : ''}`}
              onClick={() => { setListTab('pasados'); setPage(1) }}
            >
              {t('eventsPage.tabPast')}
            </button>
          </div>
        )}
        {isAdmin && (
          <button type="button" className="eventos-add-btn" onClick={handleAdd}>
            <HiPlus aria-hidden />
            <span>{t('eventsPage.addEvent')}</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="eventos-loading">
          {[1, 2, 3].map((i) => (
            <div key={i} className="eventos-loading-card" />
          ))}
        </div>
      ) : viewMode === 'calendar' ? (
        <div className="eventos-calendar">
          <div className="eventos-calendar-header">
            <button
              type="button"
              className="eventos-calendar-nav"
              onClick={() => setCalendarMonth((m) => subMonths(m, 1))}
              aria-label={t('eventsPage.prevMonth')}
            >
              ←
            </button>
            <h2 className="eventos-calendar-title">
              {format(calendarMonth, 'MMMM yyyy', { locale: dateLocale })}
            </h2>
            <button
              type="button"
              className="eventos-calendar-nav"
              onClick={() => setCalendarMonth((m) => addMonths(m, 1))}
              aria-label={t('eventsPage.nextMonth')}
            >
              →
            </button>
          </div>
          <div className="eventos-calendar-weekdays">
            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
              <div key={d} className="eventos-calendar-weekday">
                {format(new Date(2024, 0, 7 + d), 'EEE', { locale: dateLocale })}
              </div>
            ))}
          </div>
          <div className="eventos-calendar-grid">
            {calendarDays.map((day, i) => {
              if (!day) {
                return <div key={`empty-${i}`} className="eventos-calendar-day eventos-calendar-day--empty" />
              }
              const key = format(day, 'yyyy-MM-dd')
              const dayEvents = eventsByDay[key] || []
              return (
                <div
                  key={key}
                  className={`eventos-calendar-day ${isSameMonth(day, calendarMonth) ? '' : 'eventos-calendar-day--other'}`}
                >
                  <div className="eventos-calendar-day-num">{format(day, 'd')}</div>
                  <div className="eventos-calendar-day-events">
                    {dayEvents.map((ev) => renderEventCard(ev))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : events.length === 0 ? (
        <div className="eventos-empty">
          <div className="eventos-empty-icon">
            <HiCalendar aria-hidden />
          </div>
          <p className="eventos-empty-title">{t('eventsPage.emptyTitle')}</p>
          <p className="eventos-empty-desc">{t('eventsPage.empty')}</p>
          {isAdmin && (
            <button type="button" className="eventos-add-btn eventos-add-btn--empty" onClick={handleAdd}>
              <HiPlus aria-hidden />
              <span>{t('eventsPage.addEvent')}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="eventos-list">
          {eventsByMonth.keys.map((monthKey) => {
            const monthEvents = eventsByMonth.map[monthKey] || []
            const [year, month] = monthKey.split('-')
            const monthDate = new Date(parseInt(year, 10), parseInt(month, 10) - 1)
            return (
              <div key={monthKey} className="eventos-month-group">
                <h3 className="eventos-month-title">
                  {format(monthDate, 'MMMM yyyy', { locale: dateLocale })}
                </h3>
                <div className="eventos-month-events">
                  {monthEvents.map((event) => (
            <article key={event.id} className="eventos-card">
              <div className="eventos-card-main">
                <div className="eventos-card-header">
                  <h3 className="eventos-card-title">{event.nombre}</h3>
                  <span className="eventos-card-tipo">{getTipoLabel(event)}</span>
                </div>
                <div className="eventos-card-meta">
                  <span className="eventos-card-date">
                    <HiCalendar aria-hidden />
                    {formatFecha(event.fecha_hora)}
                  </span>
                  {event.lugar && (
                    <span className="eventos-card-lugar">
                      <HiLocationMarker aria-hidden />
                      {event.lugar}
                    </span>
                  )}
                </div>
                <div className="eventos-card-details">
                  {event.numero_musicos != null && (
                    <span className="eventos-card-detail eventos-card-detail--musicos">
                      <HiUserGroup aria-hidden />
                      {event.numero_musicos}
                    </span>
                  )}
                  {event.transporte && (
                    <span className="eventos-card-detail eventos-card-detail--transporte">
                      {event.transporte === 'bus' && <MdDirectionsBus aria-hidden />}
                      {event.transporte === 'coche' && <MdDirectionsCar aria-hidden />}
                      {t(`eventsPage.${TRANSPORTE_LABELS[event.transporte] || ''}`)}
                    </span>
                  )}
                  {event.uniforme && (
                    <span className="eventos-card-detail eventos-card-detail--uniforme">
                      <HiAcademicCap aria-hidden />
                      {getUniformeLabel(event)}
                    </span>
                  )}
                </div>
              </div>
              {isAdmin && (
                <div className="eventos-card-actions">
                  <button
                    type="button"
                    className="eventos-action-btn eventos-action-btn--payment"
                    onClick={() => handleOpenPayment(event)}
                    title={t('eventsPage.paymentButton')}
                    aria-label={t('eventsPage.paymentButton')}
                  >
                    <HiCurrencyEuro />
                  </button>
                  <button
                    type="button"
                    className="eventos-action-btn eventos-action-btn--assign"
                    onClick={() => navigate(`/admin/eventos/${event.id}/asignar`)}
                    title={t('eventsPage.assignMusicians')}
                    aria-label={t('eventsPage.assignMusicians')}
                  >
                    <HiUserAdd />
                  </button>
                  <button
                    type="button"
                    className="eventos-action-btn eventos-action-btn--rollcall"
                    onClick={() => navigate(`/admin/eventos/${event.id}/pasar-lista`)}
                    title={t('eventsPage.rollCall')}
                    aria-label={t('eventsPage.rollCall')}
                  >
                    <HiClipboardList />
                  </button>
                  <button
                    type="button"
                    className="eventos-action-btn eventos-action-btn--edit"
                    onClick={() => handleEdit(event)}
                    title={t('eventsPage.edit')}
                    aria-label={t('eventsPage.edit')}
                  >
                    <HiPencil />
                  </button>
                  <button
                    type="button"
                    className="eventos-action-btn eventos-action-btn--delete"
                    onClick={() => handleDelete(event)}
                    title={t('eventsPage.delete')}
                    aria-label={t('eventsPage.delete')}
                  >
                    <HiTrash />
                  </button>
                </div>
              )}
            </article>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {viewMode === 'list' && pagination && pagination.last_page > 1 && (
        <div className="eventos-pagination">
          <button
            type="button"
            className="eventos-pagination-btn"
            disabled={pagination.current_page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ←
          </button>
          <span className="eventos-pagination-info">
            {pagination.current_page} / {pagination.last_page}
          </span>
          <button
            type="button"
            className="eventos-pagination-btn"
            disabled={pagination.current_page >= pagination.last_page}
            onClick={() => setPage((p) => Math.min(pagination.last_page, p + 1))}
          >
            →
          </button>
        </div>
      )}

      {showModal && (
        <EventModal
          event={editingEvent}
          association={currentAssociation}
          onClose={handleCloseModal}
          onSuccess={() => handleSuccess(!!editingEvent)}
          token={token}
        />
      )}

      {showPaymentModal && paymentEvent && (
        <EventPaymentModal
          event={paymentEvent}
          association={currentAssociation}
          onClose={handleClosePaymentModal}
          onSuccess={handlePaymentSuccess}
          token={token}
        />
      )}
    </div>
  )
}
