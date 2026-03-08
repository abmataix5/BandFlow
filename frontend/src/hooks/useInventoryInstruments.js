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

export function useInventoryInstruments(association, token, t) {
  const [instruments, setInstruments] = useState([])
  const [pagination, setPagination] = useState(null)
  const [typeCounts, setTypeCounts] = useState({}) // { instrument_type_id → count }
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [filterTypeId, setFilterTypeId] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(25)
  const [editingInstrument, setEditingInstrument] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState('')

  const search = useDebounce(searchInput, 350)

  useEffect(() => { setPage(1) }, [search, filterTypeId, perPage])

  const load = useCallback(() => {
    if (!association || !token) return
    setLoading(true)
    setError('')
    fetchInventoryInstruments(token, association.slug, {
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
  }, [association?.id, association?.slug, token, page, perPage, search, filterTypeId])

  useEffect(() => { load() }, [load])

  const flash = (msg) => {
    setSuccessMsg(msg)
    setTimeout(() => setSuccessMsg(''), 3000)
  }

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
    if (!token || !association) return
    setModalLoading(true)
    setModalError('')
    try {
      let instrument
      if (editingInstrument) {
        instrument = await updateInventoryInstrument(token, association.slug, editingInstrument.id, formData)
      } else {
        instrument = await createInventoryInstrument(token, association.slug, formData)
        // Update type count
        const tid = instrument.instrument_type_id ?? null
        setTypeCounts((prev) => ({
          ...prev,
          [tid]: (prev[tid] || 0) + 1,
        }))
      }

      // Upload pending files sequentially
      for (const file of pendingPhotos) {
        const uploaded = await uploadInventoryInstrumentFile(token, association.slug, instrument.id, file, 'photo')
        instrument = { ...instrument, files: [...(instrument.files || []), uploaded] }
      }
      for (const file of pendingDocs) {
        const uploaded = await uploadInventoryInstrumentFile(token, association.slug, instrument.id, file, 'file')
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
    if (!token || !association || !window.confirm(t('inventoryPage.deleteInstrumentConfirm', { name: instrument.name }))) return
    setError('')
    try {
      await deleteInventoryInstrument(token, association.slug, instrument.id)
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
    if (!token || !association) return
    try {
      const uploaded = await uploadInventoryInstrumentFile(token, association.slug, instrument.id, file, type)
      setInstruments((prev) => prev.map((i) => {
        if (i.id !== instrument.id) return i
        return { ...i, files: [...(i.files || []), uploaded] }
      }))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDeleteFile = async (instrument, fileId) => {
    if (!token || !association) return
    try {
      await deleteInventoryInstrumentFile(token, association.slug, instrument.id, fileId)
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
    page, setPage, perPage, setPerPage,
    editingInstrument, showModal, modalLoading, modalError,
    handleAdd, handleEdit, handleCloseModal, handleSave, handleDelete,
    handleUploadFile, handleDeleteFile, reload: load,
  }
}
