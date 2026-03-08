import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { format, parseISO, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isToday, addMonths, subMonths, addWeeks, subWeeks } from 'date-fns'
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
  HiCurrencyEuro,
  HiChevronLeft,
  HiChevronRight,
} from 'react-icons/hi'
import { MdDirectionsBus, MdDirectionsCar } from 'react-icons/md'
import { GiTShirt } from 'react-icons/gi'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useEvents } from '../../../hooks/useEvents'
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
const TAG_LABELS = {
  entrada: 'tagEntrada',
  dinar: 'tagDinar',
  sopar: 'tagSopar',
  postdinar: 'tagPostdinar',
  postsopar: 'tagPostsopar',
  todo_el_dia: 'tagTodoElDia',
}

export default function EventosPage({ eventType = 'conciertos-ensayos' }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const dateLocale = LOCALE_MAP[i18n.language] || es

  const {
    events,
    pagination,
    loading,
    error,
    successMsg,
    showModal,
    editingEvent,
    showPaymentModal,
    paymentEvent,
    page,
    setPage,
    viewMode,
    setViewMode,
    listTab,
    setListTab,
    calendarMonth,
    setCalendarMonth,
    calendarViewMode,
    setCalendarViewMode,
    isCalle,
    handleAdd,
    handleEdit,
    handleCloseModal,
    handleSuccess,
    handleOpenPayment,
    handleClosePaymentModal,
    handlePaymentSuccess,
    handleDelete,
  } = useEvents(currentAssociation, token, eventType, t)

  const isAdmin = ['admin', 'owner'].includes(currentAssociation?.role)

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

  const getFormaPagoLabel = (event) => {
    if (!event.forma_pago) return null
    if (event.forma_pago === 'personalizado' && event.forma_pago_personalizado) {
      return event.forma_pago_personalizado
    }
    return t(`eventsPage.paymentMethod${(event.forma_pago || '').charAt(0).toUpperCase() + (event.forma_pago || '').slice(1)}`)
  }

  const getTagLabel = (tag) => {
    if (tag.startsWith('personalizada:')) return tag.replace(/^personalizada:/, '')
    return t(`eventsPage.${TAG_LABELS[tag] || ''}`) || tag
  }

  const weekStartsOn = 1 // Lunes

  const calendarDays = useMemo(() => {
    if (calendarViewMode === 'week') {
      const start = startOfWeek(calendarMonth, { weekStartsOn })
      const end = endOfWeek(calendarMonth, { weekStartsOn })
      return eachDayOfInterval({ start, end })
    }
    const start = startOfMonth(calendarMonth)
    const end = endOfMonth(calendarMonth)
    const days = eachDayOfInterval({ start, end })
    const firstWeekday = (start.getDay() - weekStartsOn + 7) % 7
    const pad = Array(firstWeekday).fill(null)
    return [...pad, ...days]
  }, [calendarMonth, calendarViewMode])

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
          {isCalle && event.importe_cobrado != null && (
            <span className={`eventos-card-payment-badge ${event.pagado ? 'eventos-card-payment-badge--paid' : 'eventos-card-payment-badge--pending'}`}>
              <HiCurrencyEuro aria-hidden />
              {event.pagado ? t('eventsPage.paymentPaid') : t('eventsPage.paymentPending')}
            </span>
          )}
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
        {event.tags?.length > 0 && (
          <div className="eventos-card-tags">
            {event.tags.map((tag) => (
              <span key={tag} className="eventos-card-tag">
                #{getTagLabel(tag)}
              </span>
            ))}
          </div>
        )}
        {isAdmin && (
          <div className="eventos-card-actions eventos-card-actions--inline">
            {isCalle && (
              <button
                type="button"
                className="eventos-action-btn eventos-action-btn--payment"
                onClick={() => handleOpenPayment(event)}
                title={t('eventsPage.paymentButton')}
                aria-label={t('eventsPage.paymentButton')}
              >
                <HiCurrencyEuro />
              </button>
            )}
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
            <div className="eventos-calendar-header-left">
              <div className="eventos-calendar-header-nav">
                <button
                  type="button"
                  className="eventos-calendar-nav"
                  onClick={() => setCalendarMonth((m) => calendarViewMode === 'week' ? subWeeks(m, 1) : subMonths(m, 1))}
                  aria-label={calendarViewMode === 'week' ? t('eventsPage.prevWeek') : t('eventsPage.prevMonth')}
                >
                  <HiChevronLeft aria-hidden />
                </button>
                <button
                  type="button"
                  className="eventos-calendar-nav"
                  onClick={() => setCalendarMonth((m) => calendarViewMode === 'week' ? addWeeks(m, 1) : addMonths(m, 1))}
                  aria-label={calendarViewMode === 'week' ? t('eventsPage.nextWeek') : t('eventsPage.nextMonth')}
                >
                  <HiChevronRight aria-hidden />
                </button>
              </div>
              <div className="eventos-calendar-view-toggle">
                <button
                  type="button"
                  className={`eventos-calendar-view-btn ${calendarViewMode === 'month' ? 'is-active' : ''}`}
                  onClick={() => setCalendarViewMode('month')}
                >
                  {t('eventsPage.viewMonth')}
                </button>
                <button
                  type="button"
                  className={`eventos-calendar-view-btn ${calendarViewMode === 'week' ? 'is-active' : ''}`}
                  onClick={() => setCalendarViewMode('week')}
                >
                  {t('eventsPage.viewWeek')}
                </button>
              </div>
            </div>
            <h2 className="eventos-calendar-title">
              {calendarViewMode === 'week'
                ? `${format(startOfWeek(calendarMonth, { weekStartsOn }), 'd MMM', { locale: dateLocale })} – ${format(endOfWeek(calendarMonth, { weekStartsOn }), "d MMM yyyy", { locale: dateLocale })}`
                : format(calendarMonth, 'MMMM yyyy', { locale: dateLocale })}
            </h2>
            <button
              type="button"
              className="eventos-calendar-nav eventos-calendar-nav--today"
              onClick={() => setCalendarMonth(new Date())}
              aria-label={t('eventsPage.today')}
            >
              {t('eventsPage.today')}
            </button>
          </div>
          <div className="eventos-calendar-weekdays">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <div key={d} className="eventos-calendar-weekday">
                {format(new Date(2024, 0, 7 + d), 'EEE', { locale: dateLocale })}
              </div>
            ))}
          </div>
          <div className={`eventos-calendar-grid ${calendarViewMode === 'week' ? 'eventos-calendar-grid--week' : ''}`}>
            {calendarDays.map((day, i) => {
              if (!day) {
                return <div key={`empty-${i}`} className="eventos-calendar-day eventos-calendar-day--empty" />
              }
              const key = format(day, 'yyyy-MM-dd')
              const dayEvents = eventsByDay[key] || []
              const isOtherMonth = calendarViewMode === 'month' && !isSameMonth(day, calendarMonth)
              return (
                <div
                  key={key}
                  className={`eventos-calendar-day ${isOtherMonth ? 'eventos-calendar-day--other' : ''} ${isToday(day) ? 'eventos-calendar-day--today' : ''}`}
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
                {event.tags?.length > 0 && (
                  <div className="eventos-card-tags">
                    {event.tags.map((tag) => (
                      <span key={tag} className="eventos-card-tag">
                        #{getTagLabel(tag)}
                      </span>
                    ))}
                  </div>
                )}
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
                      <GiTShirt aria-hidden />
                      {getUniformeLabel(event)}
                    </span>
                  )}
                </div>
                {isCalle && (
                <div className="eventos-card-payment">
                  {event.importe_cobrado != null ? (
                    <>
                      <span className="eventos-card-payment-item eventos-card-payment-item--amount">
                        <HiCurrencyEuro aria-hidden />
                        {Number(event.importe_cobrado).toLocaleString('es-ES', { minimumFractionDigits: 2 })} €
                      </span>
                      {['bus', 'coche'].includes(event.transporte) && event.coste_transporte != null && Number(event.coste_transporte) > 0 && (
                        <span className="eventos-card-payment-item eventos-card-payment-item--transport">
                          − {Number(event.coste_transporte).toLocaleString('es-ES', { minimumFractionDigits: 2 })} € {t('eventsPage.paymentTransportShort')}
                        </span>
                      )}
                      {event.porcentaje_banda != null && (
                        <span className="eventos-card-payment-item">
                          {event.porcentaje_banda}% {t('eventsPage.paymentBandShort')}
                        </span>
                      )}
                      <span className={`eventos-card-payment-status ${event.pagado ? 'eventos-card-payment-status--paid' : 'eventos-card-payment-status--pending'}`}>
                        <HiCurrencyEuro aria-hidden />
                        {event.pagado ? t('eventsPage.paymentPaid') : t('eventsPage.paymentPending')}
                      </span>
                      {getFormaPagoLabel(event) && (
                        <span className="eventos-card-payment-item eventos-card-payment-item--method">
                          {getFormaPagoLabel(event)}
                        </span>
                      )}
                      {event.cobrado_por?.name && (
                        <span className="eventos-card-payment-item eventos-card-payment-item--collected">
                          {t('eventsPage.paymentCollectedBy')}: {event.cobrado_por.name}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="eventos-card-payment-empty">{t('eventsPage.paymentNotRegistered')}</span>
                  )}
                </div>
              )}
              </div>
              {isAdmin && (
                <div className="eventos-card-actions">
                  {isCalle && (
                    <button
                      type="button"
                      className="eventos-action-btn eventos-action-btn--payment"
                      onClick={() => handleOpenPayment(event)}
                      title={t('eventsPage.paymentButton')}
                      aria-label={t('eventsPage.paymentButton')}
                    >
                      <HiCurrencyEuro />
                    </button>
                  )}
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
          eventType={eventType}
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
