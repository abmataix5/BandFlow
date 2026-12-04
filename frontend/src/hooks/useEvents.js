import { useState } from 'react'
import { format, isValid, parseISO, startOfMonth, endOfMonth, startOfWeek, endOfWeek } from 'date-fns'
import { fetchEvents, deleteEvent } from '../services/events/eventService'
import { useFlashMessage } from './useFlashMessage'
import { useQuery } from './useQuery'
import { toPage, useUrlState } from './useUrlState'

const WEEK_OPTIONS = { weekStartsOn: 1 }
const EMPTY_DATA = { events: [], pagination: null }

// Estado de la vista que vive en la URL (valores en castellano, como las rutas).
const URL_DEFAULTS = { vista: 'lista', filtro: 'activos', pagina: '1', fecha: '', escala: 'mes' }
const DATE_FORMAT = 'yyyy-MM-dd'

function parseDate(value) {
  const date = value ? parseISO(value) : null
  return date && isValid(date) ? date : new Date()
}

/** Rango visible del calendario (semana o mes) como parámetros de la API. */
function calendarRange(date, calendarViewMode) {
  const isWeek = calendarViewMode === 'week'
  const start = isWeek ? startOfWeek(date, WEEK_OPTIONS) : startOfMonth(date)
  const end = isWeek ? endOfWeek(date, WEEK_OPTIONS) : endOfMonth(date)

  return {
    from: format(start, "yyyy-MM-dd'T'00:00:00"),
    to: format(end, "yyyy-MM-dd'T'23:59:59"),
    per_page: 100,
  }
}

/**
 * Hook para la lógica de eventos: carga, filtros, paginación, calendario y CRUD.
 *
 * @param {Object} association - Asociación actual (con slug)
 * @param {string} token - Token de autenticación
 * @param {string} eventType - 'calle' | 'conciertos-ensayos'
 * @param {Function} t - Función de traducción (i18n)
 * @returns {Object} Estado y acciones para la página de eventos
 */
export function useEvents(association, token, eventType, t) {
  const slug = association?.slug ?? null
  const isCalle = eventType === 'calle'

  const [actionError, setActionError] = useState('')
  const [successMsg, notifySuccess] = useFlashMessage()
  const [showModal, setShowModal] = useState(false)
  const [editingEvent, setEditingEvent] = useState(null)
  const [paymentEvent, setPaymentEvent] = useState(null)
  const [perPage, setPerPageState] = useState(15)
  const [url, updateUrl] = useUrlState(URL_DEFAULTS)

  const viewMode = url.vista === 'calendario' ? 'calendar' : 'list'
  const listTab = url.filtro === 'pasados' ? 'pasados' : 'activos'
  const page = toPage(url.pagina)
  const calendarMonth = parseDate(url.fecha)
  const calendarViewMode = url.escala === 'semana' ? 'week' : 'month'

  const setViewMode = (mode) => updateUrl({ vista: mode === 'calendar' ? 'calendario' : 'lista' })
  const setCalendarViewMode = (mode) => updateUrl({ escala: mode === 'week' ? 'semana' : 'mes' })
  const setPage = (value) => updateUrl({ pagina: typeof value === 'function' ? value(page) : value })
  const setCalendarMonth = (value) => {
    const date = typeof value === 'function' ? value(calendarMonth) : value
    const isToday = format(date, DATE_FORMAT) === format(new Date(), DATE_FORMAT)
    updateUrl({ fecha: isToday ? '' : format(date, DATE_FORMAT) })
  }

  const params = {
    ...(viewMode === 'calendar'
      ? calendarRange(calendarMonth, calendarViewMode)
      : listTab === 'activos'
        ? { page, per_page: perPage, filter: 'activos' }
        : { page, per_page: perPage, filter: 'pasados', sort: 'desc' }),
    // Los "personalizados" se pueden crear desde ambas páginas, así que se ven en las dos.
    ...(isCalle ? { tipos: ['calle', 'personalizado'] } : { tipos: ['concierto', 'ensayo', 'personalizado'] }),
  }

  const query = useQuery(
    slug && token ? JSON.stringify([slug, params]) : null,
    (signal) => fetchEvents(token, slug, params, { signal }),
    EMPTY_DATA,
  )

  const setListTab = (tab) => updateUrl({ filtro: tab, pagina: 1 })

  const setPerPage = (value) => {
    setPerPageState(value)
    setPage(1)
  }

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
    notifySuccess(wasEdit ? t('eventsPage.updateSuccess') : t('eventsPage.createSuccess'))
    query.reload()
  }

  const handleOpenPayment = (event) => {
    if (isCalle) setPaymentEvent(event)
  }

  const handleClosePaymentModal = () => setPaymentEvent(null)

  const handlePaymentSuccess = () => {
    notifySuccess(t('eventsPage.updateSuccess'))
    query.reload()
    handleClosePaymentModal()
  }

  const handleDelete = async (event) => {
    if (!token || !slug || !window.confirm(t('eventsPage.deleteConfirm'))) return
    setActionError('')
    try {
      await deleteEvent(token, slug, event.id)
      notifySuccess(t('eventsPage.deleteSuccess'))
      query.reload()
    } catch (err) {
      setActionError(err.message)
    }
  }

  return {
    events: query.data.events,
    pagination: query.data.pagination,
    loading: query.loading,
    error: actionError || query.error,
    successMsg,
    showModal,
    editingEvent,
    showPaymentModal: paymentEvent !== null,
    paymentEvent,
    page,
    setPage,
    perPage,
    setPerPage,
    viewMode,
    setViewMode,
    listTab,
    setListTab,
    calendarMonth,
    setCalendarMonth,
    calendarViewMode,
    setCalendarViewMode,
    isCalle,
    loadEvents: query.reload,
    handleAdd,
    handleEdit,
    handleCloseModal,
    handleSuccess,
    handleOpenPayment,
    handleClosePaymentModal,
    handlePaymentSuccess,
    handleDelete,
  }
}
