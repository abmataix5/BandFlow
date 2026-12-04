import { useState, useEffect, useCallback } from 'react'
import {
  fetchInventoryInstruments,
  createInventoryInstrument,
  updateInventoryInstrument,
  deleteInventoryInstrument,
  uploadInventoryInstrumentFile,
  deleteInventoryInstrumentFile,
} from '../services/inventory/inventoryService'
import { useDebounce } from './useDebounce'
import { useFlashMessage } from './useFlashMessage'
import { toPage, useUrlState } from './useUrlState'

// Tipo, búsqueda, página y vista en la URL: se conservan al volver atrás.
const URL_DEFAULTS = { tipo: '', buscar: '', pagina: '1', vista: 'lista' }

export function useInventoryInstruments(association, token, t) {
  const slug = association?.slug ?? null
  const [instruments, setInstruments] = useState([])
  const [pagination, setPagination] = useState(null)
  const [typeCounts, setTypeCounts] = useState({}) // { instrument_type_id → count }
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, flash] = useFlashMessage()
  const [url, updateUrl] = useUrlState(URL_DEFAULTS)
  const filterTypeId = url.tipo
  const search = url.buscar
  const page = toPage(url.pagina)
  const viewMode = url.vista === 'cuadricula' ? 'grid' : 'list'
  // El buscador se escribe en local y pasa a la URL con retardo, no a cada tecla.
  const [searchInput, setSearchInput] = useState(url.buscar)
  const [perPage, setPerPageState] = useState(25)
  const [editingInstrument, setEditingInstrument] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState('')

  const debouncedSearch = useDebounce(searchInput, 350)

  useEffect(() => {
    if (debouncedSearch !== search) updateUrl({ buscar: debouncedSearch.trim(), pagina: 1 })
    // Solo reacciona a lo que escribe el usuario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  // Cambiar un filtro siempre vuelve a la primera página.
  const setPage = (value) => updateUrl({ pagina: typeof value === 'function' ? value(page) : value })
  const setFilterTypeId = (value) => updateUrl({ tipo: value, pagina: 1 })
  const setViewMode = (mode) => updateUrl({ vista: mode === 'grid' ? 'cuadricula' : 'lista' })
  const setPerPage = (value) => {
    setPerPageState(value)
    setPage(1)
  }

  const load = useCallback(() => {
    if (!slug || !token) return
    setLoading(true)
    setError('')
    fetchInventoryInstruments(token, slug, {
      page,
      per_page: perPage,
      search: search || undefined,
      instrument_type_id: filterTypeId || undefined,
    })
      .then(({ instruments: list, pagination: pag, typeCounts: tc }) => {
        setInstruments(list)
        setPagination(pag)
        setTypeCounts(tc)
      })
      .catch((err) => {
        setError(err.message)
        setInstruments([])
        setPagination(null)
      })
      .finally(() => setLoading(false))
  }, [slug, token, page, perPage, search, filterTypeId])

  useEffect(() => { load() }, [load])


  const handleAdd = () => {
    setEditingInstrument(null)
    setModalError('')
    setShowModal(true)
  }

  const handleEdit = (instrument) => {
    setEditingInstrument(instrument)
    setModalError('')
    setShowModal(true)
  }

  const handleCloseModal = () => {
    setShowModal(false)
    setEditingInstrument(null)
    setModalError('')
  }

  // formData: the instrument fields
  // pendingPhotos: File[] — photos to upload after save
  // pendingDocs: File[] — docs to upload after save
  const handleSave = async (formData, pendingPhotos = [], pendingDocs = []) => {
    if (!token || !slug) return
    setModalLoading(true)
    setModalError('')
    try {
      let instrument
      if (editingInstrument) {
        instrument = await updateInventoryInstrument(token, slug, editingInstrument.id, formData)
      } else {
        instrument = await createInventoryInstrument(token, slug, formData)
        // Update type count
        const tid = instrument.instrument_type_id ?? null
        setTypeCounts((prev) => ({
          ...prev,
          [tid]: (prev[tid] || 0) + 1,
        }))
      }

      // Upload pending files sequentially
      for (const file of pendingPhotos) {
        const uploaded = await uploadInventoryInstrumentFile(token, slug, instrument.id, file, 'photo')
        instrument = { ...instrument, files: [...(instrument.files || []), uploaded] }
      }
      for (const file of pendingDocs) {
        const uploaded = await uploadInventoryInstrumentFile(token, slug, instrument.id, file, 'file')
        instrument = { ...instrument, files: [...(instrument.files || []), uploaded] }
      }

      if (editingInstrument) {
        setInstruments((prev) => prev.map((i) => (i.id === instrument.id ? instrument : i)))
        flash(t('inventoryPage.updateSuccess'))
      } else {
        setInstruments((prev) => [instrument, ...prev])
        flash(t('inventoryPage.createSuccess'))
      }
      handleCloseModal()
    } catch (err) {
      setModalError(err.message)
    } finally {
      setModalLoading(false)
    }
  }

  const handleDelete = async (instrument) => {
    if (!token || !slug || !window.confirm(t('inventoryPage.deleteInstrumentConfirm', { name: instrument.name }))) return
    setError('')
    try {
      await deleteInventoryInstrument(token, slug, instrument.id)
      setInstruments((prev) => prev.filter((i) => i.id !== instrument.id))
      // Update type count
      const tid = instrument.instrument_type_id ?? null
      setTypeCounts((prev) => ({
        ...prev,
        [tid]: Math.max(0, (prev[tid] || 0) - 1),
      }))
      flash(t('inventoryPage.deleteSuccess'))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleUploadFile = async (instrument, file, type) => {
    if (!token || !slug) return
    try {
      const uploaded = await uploadInventoryInstrumentFile(token, slug, instrument.id, file, type)
      setInstruments((prev) => prev.map((i) => {
        if (i.id !== instrument.id) return i
        return { ...i, files: [...(i.files || []), uploaded] }
      }))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDeleteFile = async (instrument, fileId) => {
    if (!token || !slug) return
    try {
      await deleteInventoryInstrumentFile(token, slug, instrument.id, fileId)
      setInstruments((prev) => prev.map((i) => {
        if (i.id !== instrument.id) return i
        return { ...i, files: (i.files || []).filter((f) => f.id !== fileId) }
      }))
    } catch (err) {
      setError(err.message)
    }
  }

  return {
    instruments, pagination, typeCounts, loading, error, successMsg,
    searchInput, setSearchInput, filterTypeId, setFilterTypeId,
    page, setPage, perPage, setPerPage, viewMode, setViewMode,
    editingInstrument, showModal, modalLoading, modalError,
    handleAdd, handleEdit, handleCloseModal, handleSave, handleDelete,
    handleUploadFile, handleDeleteFile, reload: load,
  }
}
