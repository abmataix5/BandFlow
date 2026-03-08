import { useState, useEffect, useCallback } from 'react'
import { fetchMembers, updateMember, deleteMember } from '../services/associations/associationService'
import { fetchInstruments } from '../services/instruments/instrumentService'
import { useDebounce } from './useDebounce'

/**
 * Hook para la lógica de miembros: carga, filtros, paginación y CRUD.
 *
 * @param {Object} association - Asociación actual (con slug)
 * @param {string} token - Token de autenticación
 * @param {Function} t - Función de traducción (i18n)
 * @returns {Object} Estado y acciones para la página de miembros
 */
export function useMembers(association, token, t) {
  const [data, setData] = useState({
    summary: { active: 0, inactive: 0, on_leave: 0 },
    members: [],
    pagination: null,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [instruments, setInstruments] = useState([])
  const [filterNameInput, setFilterNameInput] = useState('')
  const [filterInstrument, setFilterInstrument] = useState('')
  const [filterTenure, setFilterTenure] = useState('')
  const [perPage, setPerPage] = useState(50)
  const [page, setPage] = useState(1)
  const [editingMember, setEditingMember] = useState(null)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const filterName = useDebounce(filterNameInput, 350)

  useEffect(() => {
    if (token) {
      fetchInstruments(token).then(setInstruments).catch(() => setInstruments([]))
    }
  }, [token])

  useEffect(() => {
    setPage(1)
  }, [filterName, filterInstrument, filterTenure, perPage])

  const loadMembers = useCallback(
    (opts = {}) => {
      if (!association || !token) return
      setLoading(true)
      setError('')
      const params = {
        per_page: opts.per_page ?? perPage,
        page: opts.page ?? page,
        name: filterName.trim() || undefined,
        instrument_id: filterInstrument || undefined,
        tenure: filterTenure || undefined,
      }
      fetchMembers(token, association.slug, params)
        .then(setData)
        .catch((err) => {
          setError(err.message)
          setData({ summary: { active: 0, inactive: 0, on_leave: 0 }, members: [], pagination: null })
        })
        .finally(() => setLoading(false))
    },
    [association?.id, association?.slug, token, page, perPage, filterName, filterInstrument, filterTenure]
  )

  useEffect(() => {
    if (association && token) {
      loadMembers({ page, per_page: perPage })
    }
  }, [association?.id, association?.slug, token, loadMembers, page, perPage])

  const clearFilters = () => {
    setFilterNameInput('')
    setFilterInstrument('')
    setFilterTenure('')
  }

  const handleEdit = (member) => {
    setModalError('')
    setEditingMember(member)
  }

  const handleCloseModal = () => {
    setEditingMember(null)
    setModalError('')
  }

  const handleSaveMember = async (formData) => {
    if (!token || !association || !editingMember) return
    setModalLoading(true)
    setModalError('')
    try {
      await updateMember(token, association.slug, editingMember.id, formData)
      setSuccessMsg(t('membersPage.updateSuccess'))
      setTimeout(() => setSuccessMsg(''), 3000)
      handleCloseModal()
      loadMembers()
    } catch (err) {
      setModalError(err.message)
    } finally {
      setModalLoading(false)
    }
  }

  const handleDelete = async (member) => {
    if (!token || !association || !window.confirm(t('membersPage.deleteConfirm', { name: member.name }))) return
    setError('')
    try {
      await deleteMember(token, association.slug, member.id)
      setSuccessMsg(t('membersPage.deleteSuccess'))
      setTimeout(() => setSuccessMsg(''), 3000)
      loadMembers()
    } catch (err) {
      setError(err.message)
    }
  }

  return {
    members: data.members,
    summary: data.summary,
    pagination: data.pagination,
    loading,
    error,
    instruments,
    filterNameInput,
    setFilterNameInput,
    filterInstrument,
    setFilterInstrument,
    filterTenure,
    setFilterTenure,
    clearFilters,
    page,
    setPage,
    perPage,
    setPerPage,
    editingMember,
    modalLoading,
    modalError,
    successMsg,
    loadMembers,
    handleEdit,
    handleCloseModal,
    handleSaveMember,
    handleDelete,
  }
}
