import { useState, useEffect, useCallback } from 'react'
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek } from 'date-fns'
import { fetchEvents, deleteEvent } from '../services/events/eventService'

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
  const isCalle = eventType === 'calle'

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
  const [calendarViewMode, setCalendarViewMode] = useState('month')

  const loadEvents = useCallback(() => {
    if (!association || !token) return
    setLoading(true)
    setError('')
    const baseParams =
      viewMode === 'calendar'
        ? (() => {
            const weekStartsOn = 1
            const start =
              calendarViewMode === 'week'
                ? startOfWeek(calendarMonth, { weekStartsOn })
                : startOfMonth(calendarMonth)
            const end =
              calendarViewMode === 'week'
                ? endOfWeek(calendarMonth, { weekStartsOn })
                : endOfMonth(calendarMonth)
            return {
              from: format(start, "yyyy-MM-dd'T'00:00:00"),
              to: format(end, "yyyy-MM-dd'T'23:59:59"),
              per_page: 100,
            }
          })()
        : listTab === 'activos'
          ? { page, per_page: perPage, filter: 'activos' }
          : { page, per_page: perPage, filter: 'pasados', sort: 'desc' }
    const tipoFilter = isCalle ? { tipo: 'calle' } : { tipos: ['concierto', 'ensayo'] }
    const params = { ...baseParams, ...tipoFilter }
    fetchEvents(token, association.slug, params)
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
  }, [
    association?.id,
    association?.slug,
    token,
    eventType,
    viewMode,
    listTab,
    page,
    perPage,
    calendarMonth,
    calendarViewMode,
  ])

  useEffect(() => {
    loadEvents()
  }, [loadEvents])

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
    if (!isCalle) return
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
    if (!token || !association || !window.confirm(t('eventsPage.deleteConfirm'))) return
    setError('')
    try {
      await deleteEvent(token, association.slug, event.id)
      setSuccessMsg(t('eventsPage.deleteSuccess'))
      setTimeout(() => setSuccessMsg(''), 3000)
      loadEvents()
    } catch (err) {
      setError(err.message)
    }
  }

  return {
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
    loadEvents,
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
