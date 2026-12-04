import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { format, parseISO, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isToday, addMonths, subMonths, addWeeks, subWeeks, differenceInCalendarDays, isPast } from 'date-fns'
import { es, enUS, ca } from 'date-fns/locale'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  IconBus,
  IconCalendar,
  IconCar,
  IconChevronLeft,
  IconChevronRight,
  IconCheckCircle,
  IconClipboard,
  IconClock,
  IconClose,
  IconEdit,
  IconEuro,
  IconList,
  IconPin,
  IconPlus,
  IconShirt,
  IconTrash,
  IconUserAdd,
  IconUsers,
} from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useEvents } from '../../../hooks/useEvents'
import { fromHere } from '../../../hooks/useBackNavigation'
import { useScrollRestoration } from '../../../hooks/useScrollRestoration'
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

/** Las importaciones sin hora quedan a las 00:00: se muestra como "por confirmar". */
function isTimeUnknown(date) {
  return format(date, 'HH:mm') === '00:00'
}

function formatMoney(value) {
  return `${Number(value).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
}

function EventCard({ event, isCalle, isAdmin, isNext, dateLocale, labels, onRollCall, onAssign, onPayment, onEdit, onDelete }) {
  const { t } = useTranslation()
  const date = parseISO(event.fecha_hora)
  const days = differenceInCalendarDays(date, new Date())
  const past = isPast(date) && days < 0
  const members = event.members || []
  const total = members.length || event.numero_musicos || 0
  const marked = members.filter((m) => m.asistio !== null && m.asistio !== undefined)
  const present = marked.filter((m) => m.asistio).length
  const drivers = members.filter((m) => m.conductor).length || event.num_coches || 0
  const firstLine = (event.descripcion || '').split('\n').find((l) => l.trim() && !/^hora per confirmar$/i.test(l.trim()))
  const timeUnknown = isTimeUnknown(date)
  const declined = members.filter((m) => m.estado === 'rechazado').length
  const unanswered = members.filter((m) => m.estado === 'pendiente').length

  let relative = null
  if (days === 0) relative = t('eventsPage.relToday')
  else if (days === 1) relative = t('eventsPage.relTomorrow')
  else if (days > 1 && days <= 7) relative = t('eventsPage.relInDays', { count: days })

  // Progreso de la lista para la barra del pie (solo si ya se ha empezado a pasar).
  const rollCallPct = members.length ? Math.round((marked.length / members.length) * 100) : 0

  return (
    <article className={`ev-card ${isNext ? 'is-next' : ''} ${past ? 'is-past' : ''}`}>
      <header className="ev-card-head">
        <div className="ev-date" aria-hidden>
          <span className="ev-date-weekday">{format(date, 'EEE', { locale: dateLocale })}</span>
          <span className="ev-date-day">{format(date, 'd')}</span>
          <span className="ev-date-month">{format(date, 'MMM', { locale: dateLocale })}</span>
        </div>
        <div className="ev-head-text">
          <div className="ev-chips">
            {isNext && <span className="ev-chip ev-chip--next">{t('eventsPage.nextEvent')}</span>}
            {relative && <span className="ev-chip ev-chip--soon">{relative}</span>}
            {(!isCalle || event.tipo === 'personalizado') && <span className="ev-chip">{labels.tipo(event)}</span>}
          </div>
          <h3 className="ev-title">{event.nombre}</h3>
          <p className="ev-time">
            <IconClock aria-hidden />
            <span className="ev-sr-date">{format(date, "EEEE d 'de' MMMM yyyy", { locale: dateLocale })} · </span>
            {timeUnknown ? <span className="is-warning">{t('eventsPage.timeTbc')}</span> : format(date, 'HH:mm')}
          </p>
        </div>
        {isAdmin && (
          <div className="ev-head-actions">
            <button type="button" className="ev-icon-btn" onClick={onEdit} title={t('eventsPage.edit')} aria-label={`${t('eventsPage.edit')}: ${event.nombre}`}>
              <IconEdit aria-hidden />
            </button>
            <button type="button" className="ev-icon-btn ev-icon-btn--danger" onClick={onDelete} title={t('eventsPage.delete')} aria-label={`${t('eventsPage.delete')}: ${event.nombre}`}>
              <IconTrash aria-hidden />
            </button>
          </div>
        )}
      </header>

      <dl className="ev-facts">
        <div className="ev-fact">
          <dt><IconPin aria-hidden /><span className="ev-sr-date">{t('eventsPage.lugar')}</span></dt>
          <dd>{event.lugar || '—'}</dd>
        </div>
        <div className="ev-fact">
          <dt><IconUsers aria-hidden /><span className="ev-sr-date">{t('eventsPage.numeroMusicos')}</span></dt>
          <dd>{t('eventsPage.musiciansCount', { count: total })}</dd>
        </div>
        <div className="ev-fact">
          <dt><IconShirt aria-hidden /><span className="ev-sr-date">{t('eventsPage.uniforme')}</span></dt>
          <dd>{event.uniforme ? labels.uniforme(event) : '—'}</dd>
        </div>
        <div className="ev-fact">
          <dt>
            {event.transporte === 'bus' ? <IconBus aria-hidden /> : <IconCar aria-hidden />}
            <span className="ev-sr-date">{t('eventsPage.transporte')}</span>
          </dt>
          <dd>
            {event.transporte === 'coche' && drivers > 0
              ? t('eventsPage.carsCount', { count: drivers })
              : event.transporte
                ? t(`eventsPage.${TRANSPORTE_LABELS[event.transporte]}`)
                : '—'}
          </dd>
        </div>
      </dl>

      {(event.tags?.length > 0 || firstLine) && (
        <p className="ev-extra">
          {event.tags?.map((tag) => (
            <span key={tag} className="ev-tag">#{labels.tag(tag)}</span>
          ))}
          {firstLine && <span className="ev-note">{firstLine}</span>}
        </p>
      )}

      <div className="ev-status">
        {!past && declined > 0 && (
          <button type="button" className="ev-status-item is-danger" onClick={onAssign} title={t('eventsPage.declinedHint')}>
            <IconClose aria-hidden />
            {t('eventsPage.declinedCount', { count: declined })}
          </button>
        )}
        {!past && unanswered > 0 && (
          <span className="ev-status-item is-warning">
            <IconClock aria-hidden />
            {t('eventsPage.unansweredCount', { count: unanswered })}
          </span>
        )}
        {marked.length > 0 ? (
          <span className={`ev-status-item ${marked.length === members.length ? 'is-ok' : ''}`}>
            <IconCheckCircle aria-hidden />
            {t('eventsPage.rollCallDone', { present, total: members.length })}
          </span>
        ) : past && members.length > 0 ? (
          <span className="ev-status-item is-warning">
            <IconClipboard aria-hidden />
            {t('eventsPage.rollCallMissing')}
          </span>
        ) : null}
        {isCalle && (
          event.importe_cobrado != null ? (
            <span className={`ev-status-item ${event.pagado ? 'is-ok' : 'is-warning'}`}>
              <IconEuro aria-hidden />
              {formatMoney(event.importe_cobrado)} · {event.pagado ? t('eventsPage.paymentPaid') : t('eventsPage.paymentPending')}
            </span>
          ) : past ? (
            <span className="ev-status-item is-muted">
              <IconEuro aria-hidden />
              {t('eventsPage.paymentNotRegistered')}
            </span>
          ) : null
        )}
      </div>

      {isAdmin && (
        <footer className="ev-card-foot">
          {marked.length > 0 && (
            <span className="ev-progress" aria-hidden>
              <span style={{ width: `${rollCallPct}%` }} />
            </span>
          )}
          <button type="button" className="ev-btn ev-btn--primary" onClick={onRollCall}>
            <IconClipboard aria-hidden />
            <span>{t('eventsPage.rollCall')}</span>
          </button>
          <button type="button" className="ev-btn ev-btn--square" onClick={onAssign} title={t('eventsPage.assignMusicians')} aria-label={`${t('eventsPage.assignMusicians')}: ${event.nombre}`}>
            <IconUserAdd aria-hidden />
          </button>
          {isCalle && (
            <button type="button" className="ev-btn ev-btn--square" onClick={onPayment} title={t('eventsPage.paymentButton')} aria-label={`${t('eventsPage.paymentButton')}: ${event.nombre}`}>
              <IconEuro aria-hidden />
            </button>
          )}
        </footer>
      )}
    </article>
  )
}

export default function EventosPage({ eventType = 'conciertos-ensayos' }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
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

  useScrollRestoration(!loading)

  // Las subpáginas del evento vuelven aquí con la misma vista, filtro y página.
  const openEventPage = (event, page) => navigate(`/admin/eventos/${event.id}/${page}`, { state: fromHere(location) })

  const isAdmin = ['admin', 'owner'].includes(currentAssociation?.role)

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

  const labels = { tipo: getTipoLabel, uniforme: getUniformeLabel, tag: getTagLabel }

  // Primer acto que aún no ha pasado: se destaca en la pestaña de activos.
  const nextEventId = listTab === 'activos' && pagination?.current_page <= 1 ? events[0]?.id : null

  // En el calendario cada acto es una entrada compacta; al pulsarla se pasa lista.
  const renderCalendarItem = (event) => {
    const date = parseISO(event.fecha_hora)
    return (
      <button
        key={event.id}
        type="button"
        className="ev-cal-item"
        onClick={() => (isAdmin ? openEventPage(event, 'pasar-lista') : null)}
        title={`${event.nombre}${event.lugar ? ` · ${event.lugar}` : ''}`}
        disabled={!isAdmin}
      >
        <span className="ev-cal-time">{isTimeUnknown(date) ? '¿?' : format(date, 'HH:mm')}</span>
        <span className="ev-cal-name">{event.nombre}</span>
      </button>
    )
  }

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
            <IconList aria-hidden />
            <span>{t('eventsPage.viewList')}</span>
          </button>
          <button
            type="button"
            className={`eventos-view-btn ${viewMode === 'calendar' ? 'is-active' : ''}`}
            onClick={() => setViewMode('calendar')}
            title={t('eventsPage.viewCalendar')}
            aria-label={t('eventsPage.viewCalendar')}
          >
            <IconCalendar aria-hidden />
            <span>{t('eventsPage.viewCalendar')}</span>
          </button>
        </div>
        {viewMode === 'list' && (
          <div className="eventos-tabs">
            <button
              type="button"
              className={`eventos-tab ${listTab === 'activos' ? 'is-active' : ''}`}
              onClick={() => setListTab('activos')}
            >
              {t('eventsPage.tabActive')}
            </button>
            <button
              type="button"
              className={`eventos-tab ${listTab === 'pasados' ? 'is-active' : ''}`}
              onClick={() => setListTab('pasados')}
            >
              {t('eventsPage.tabPast')}
            </button>
          </div>
        )}
        {isAdmin && (
          <button type="button" className="eventos-add-btn" onClick={handleAdd}>
            <IconPlus aria-hidden />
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
                  <IconChevronLeft aria-hidden />
                </button>
                <button
                  type="button"
                  className="eventos-calendar-nav"
                  onClick={() => setCalendarMonth((m) => calendarViewMode === 'week' ? addWeeks(m, 1) : addMonths(m, 1))}
                  aria-label={calendarViewMode === 'week' ? t('eventsPage.nextWeek') : t('eventsPage.nextMonth')}
                >
                  <IconChevronRight aria-hidden />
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
                    {dayEvents.map((ev) => renderCalendarItem(ev))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : events.length === 0 ? (
        <div className="eventos-empty">
          <div className="eventos-empty-icon">
            <IconCalendar aria-hidden />
          </div>
          <p className="eventos-empty-title">{t('eventsPage.emptyTitle')}</p>
          <p className="eventos-empty-desc">{t('eventsPage.empty')}</p>
          {isAdmin && (
            <button type="button" className="eventos-add-btn eventos-add-btn--empty" onClick={handleAdd}>
              <IconPlus aria-hidden />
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
                <h2 className="eventos-month-title">
                  <span>{format(monthDate, 'MMMM yyyy', { locale: dateLocale })}</span>
                  <span className="eventos-month-count">{monthEvents.length}</span>
                </h2>
                <div className="eventos-month-events">
                  {monthEvents.map((event) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      isCalle={isCalle}
                      isAdmin={isAdmin}
                      isNext={event.id === nextEventId}
                      dateLocale={dateLocale}
                      labels={labels}
                      onRollCall={() => openEventPage(event, 'pasar-lista')}
                      onAssign={() => openEventPage(event, 'asignar')}
                      onPayment={() => handleOpenPayment(event)}
                      onEdit={() => handleEdit(event)}
                      onDelete={() => handleDelete(event)}
                    />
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
            aria-label={t('membersPage.prevPage')}
          >
            <IconChevronLeft aria-hidden />
          </button>
          <span className="eventos-pagination-info">
            {t('membersPage.pageOf', { page: pagination.current_page, pages: pagination.last_page })}
          </span>
          <button
            type="button"
            className="eventos-pagination-btn"
            disabled={pagination.current_page >= pagination.last_page}
            onClick={() => setPage((p) => Math.min(pagination.last_page, p + 1))}
            aria-label={t('membersPage.nextPage')}
          >
            <IconChevronRight aria-hidden />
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
