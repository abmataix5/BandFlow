import { useEffect, useState } from 'react'
import { fetchMembers, updateMember, deleteMember } from '../services/associations/associationService'
import { useDebounce } from './useDebounce'
import { useFlashMessage } from './useFlashMessage'
import { useHistoryModal } from './useHistoryModal'
import { useQuery } from './useQuery'
import { toPage, useUrlState } from './useUrlState'

const EMPTY_DATA = {
  summary: { active: 0, inactive: 0, on_leave: 0 },
  members: [],
  instruments: [],
  pagination: null,
}

export const MEMBER_SORTS = ['last_name', 'first_name', 'instrument', 'tenure']
export const MEMBER_STATUSES = ['active', 'on_leave', 'inactive']
export const PER_PAGE_OPTIONS = [15, 50, 100, 200, 500]
const DEFAULT_PER_PAGE = 100

// Filtros, orden y página en la URL: se conservan al volver atrás o recargar.
const URL_DEFAULTS = {
  nombre: '',
  estado: '',
  instrumento: '',
  antiguedad: '',
  orden: MEMBER_SORTS[0],
  pagina: '1',
  por_pagina: String(DEFAULT_PER_PAGE),
}

/**
 * Hook para la lógica de miembros: carga, filtros, paginación y CRUD.
 *
 * @param {Object} association - Asociación actual (con slug)
 * @param {string} token - Token de autenticación
 * @param {Function} t - Función de traducción (i18n)
 * @returns {Object} Estado y acciones para la página de miembros
 */
export function useMembers(association, token, t) {
  const slug = association?.slug ?? null

  const [url, updateUrl] = useUrlState(URL_DEFAULTS)
  const filterStatus = MEMBER_STATUSES.includes(url.estado) ? url.estado : ''
  const filterInstrument = url.instrumento
  const filterTenure = url.antiguedad
  const sort = MEMBER_SORTS.includes(url.orden) ? url.orden : MEMBER_SORTS[0]
  const page = toPage(url.pagina)
  const perPage = PER_PAGE_OPTIONS.includes(Number(url.por_pagina)) ? Number(url.por_pagina) : DEFAULT_PER_PAGE

  // El buscador se escribe en local y pasa a la URL con retardo, no a cada tecla.
  const [filterNameInput, setFilterNameInput] = useState(url.nombre)
  const filterName = url.nombre
  const debouncedName = useDebounce(filterNameInput, 300)

  useEffect(() => {
    if (debouncedName.trim() !== filterName) updateUrl({ nombre: debouncedName.trim(), pagina: 1 })
    // Solo reacciona a lo que escribe el usuario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedName])

  // Si la URL cambia por fuera (atrás/adelante), el buscador se sincroniza.
  const [syncedName, setSyncedName] = useState(filterName)
  if (syncedName !== filterName) {
    setSyncedName(filterName)
    if (filterNameInput.trim() !== filterName) setFilterNameInput(filterName)
  }

  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMsg, notifySuccess] = useFlashMessage(4000)

  const editModal = useHistoryModal('member-edit')
  const addModal = useHistoryModal('member-add')

  const filters = {
    name: filterName || undefined,
    status: filterStatus || undefined,
    instrument_id: filterInstrument || undefined,
    tenure: filterTenure || undefined,
    sort,
  }
  // Por secciones se pide la banda entera: paginar partiría una sección en dos páginas.
  const params = sort === 'instrument' ? { ...filters, per_page: 'all' } : { ...filters, per_page: perPage, page }

  const membersQuery = useQuery(
    slug && token ? JSON.stringify([slug, params]) : null,
    (signal) => fetchMembers(token, slug, params, { signal }),
    EMPTY_DATA,
  )
  const data = membersQuery.data

  // Si la página pedida ya no existe (p. ej. tras borrar), se va a la última.
  const lastPage = data.pagination?.last_page
  useEffect(() => {
    if (!membersQuery.loading && lastPage && page > lastPage) updateUrl({ pagina: lastPage })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [membersQuery.loading, lastPage, page])

  // Cambiar un filtro siempre vuelve a la primera página.
  const setFilterStatus = (value) => updateUrl({ estado: value, pagina: 1 })
  const setFilterInstrument = (value) => updateUrl({ instrumento: value, pagina: 1 })
  const setFilterTenure = (value) => updateUrl({ antiguedad: value, pagina: 1 })
  const setSort = (value) => updateUrl({ orden: value, pagina: 1 })
  const setPage = (value) => updateUrl({ pagina: typeof value === 'function' ? value(page) : value })
  const setPerPage = (value) => updateUrl({ por_pagina: value, pagina: 1 })

  const clearName = () => {
    setFilterNameInput('')
    updateUrl({ nombre: '', pagina: 1 })
  }

  const clearFilters = () => {
    setFilterNameInput('')
    updateUrl({ nombre: '', estado: '', instrumento: '', antiguedad: '', pagina: 1 })
  }

  const hasFilters = Boolean(filterName || filterStatus || filterInstrument || filterTenure)

  // El miembro en edición vive en el historial; se busca el dato fresco en la lista.
  const editingId = editModal.data?.id
  const editingMember = editModal.isOpen
    ? data.members.find((m) => m.id === editingId) ?? editModal.data
    : null

  const handleEdit = (member) => {
    setModalError('')
    editModal.open(member)
  }

  const handleCloseModal = () => {
    setModalError('')
    editModal.close()
  }

  const handleSaveMember = async (formData) => {
    if (!token || !slug || !editingMember) return
    setModalLoading(true)
    setModalError('')
    try {
      await updateMember(token, slug, editingMember.id, formData)
      notifySuccess(t('membersPage.updateSuccess'))
      editModal.close()
      membersQuery.reload()
    } catch (err) {
      setModalError(err.message)
    } finally {
      setModalLoading(false)
    }
  }

  const handleDelete = async (member) => {
    if (!token || !slug || !window.confirm(t('membersPage.deleteConfirm', { name: member.name }))) return
    setActionError('')
    try {
      await deleteMember(token, slug, member.id)
      notifySuccess(t('membersPage.deleteSuccess', { name: member.name }))
      membersQuery.reload()
    } catch (err) {
      setActionError(err.message)
    }
  }

  return {
    members: data.members,
    summary: data.summary,
    instruments: data.instruments,
    pagination: data.pagination,
    // Primera carga (aún sin datos) frente a recargas con la lista ya visible.
    initialLoading: membersQuery.loading && data === EMPTY_DATA,
    refreshing: membersQuery.loading && data !== EMPTY_DATA,
    error: actionError || membersQuery.error,
    dismissError: () => setActionError(''),
    filters,
    filterNameInput,
    setFilterNameInput,
    clearName,
    filterStatus,
    setFilterStatus,
    filterInstrument,
    setFilterInstrument,
    filterTenure,
    setFilterTenure,
    sort,
    setSort,
    hasFilters,
    clearFilters,
    page,
    setPage,
    perPage,
    setPerPage,
    editingMember,
    modalLoading,
    modalError,
    successMsg,
    notifySuccess,
    loadMembers: membersQuery.reload,
    handleEdit,
    handleCloseModal,
    handleSaveMember,
    handleDelete,
    addMemberOpen: addModal.isOpen,
    openAddMember: () => addModal.open(),
    closeAddMember: addModal.close,
  }
}
