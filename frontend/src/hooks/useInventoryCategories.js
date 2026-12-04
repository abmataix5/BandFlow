import { useState, useEffect, useCallback, useRef } from 'react'
import { useFlashMessage } from './useFlashMessage'
import { useUrlState } from './useUrlState'
import {
  fetchInventoryCategories,
  createInventoryCategory,
  updateInventoryCategory,
  deleteInventoryCategory,
  fetchInventoryItems,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  uploadInventoryItemFile,
  deleteInventoryItemFile,
} from '../services/inventory/inventoryService'

// Categoría abierta en la URL: se conserva al volver atrás o recargar.
const URL_DEFAULTS = { categoria: '' }

export function useInventoryCategories(association, token, t) {
  const slug = association?.slug ?? null
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, flash] = useFlashMessage()

  // Category modal
  const [editingCategory, setEditingCategory] = useState(null)
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [categoryModalParent, setCategoryModalParent] = useState(null)
  const [categoryModalLoading, setCategoryModalLoading] = useState(false)
  const [categoryModalError, setCategoryModalError] = useState('')

  // Expanded category (to show its items)
  const [url, updateUrl] = useUrlState(URL_DEFAULTS)
  const expandedCategoryId = url.categoria ? Number(url.categoria) : null
  const [categoryItems, setCategoryItems] = useState({})
  const [categoryPagination, setCategoryPagination] = useState({})
  const [itemsLoading, setItemsLoading] = useState({})
  const itemsPerPage = 25

  // Item modal
  const [editingItem, setEditingItem] = useState(null)
  const [showItemModal, setShowItemModal] = useState(false)
  const [itemModalCategory, setItemModalCategory] = useState(null)
  const [itemModalLoading, setItemModalLoading] = useState(false)
  const [itemModalError, setItemModalError] = useState('')


  const loadCategories = useCallback(() => {
    if (!slug || !token) return
    setLoading(true)
    setError('')
    fetchInventoryCategories(token, slug)
      .then(setCategories)
      .catch((err) => { setError(err.message); setCategories([]) })
      .finally(() => setLoading(false))
  }, [slug, token])

  useEffect(() => { loadCategories() }, [loadCategories])

  const loadCategoryItems = useCallback(async (categoryId, page = 1) => {
    if (!slug || !token) return
    setItemsLoading((prev) => ({ ...prev, [categoryId]: true }))
    try {
      const { items, pagination } = await fetchInventoryItems(token, slug, categoryId, {
        per_page: itemsPerPage,
        page,
      })
      setCategoryItems((prev) => ({ ...prev, [categoryId]: items }))
      setCategoryPagination((prev) => ({ ...prev, [categoryId]: pagination }))
    } catch (err) {
      setError(err.message)
    } finally {
      setItemsLoading((prev) => ({ ...prev, [categoryId]: false }))
    }
  }, [slug, token])

  const toggleCategory = (categoryId) => {
    updateUrl({ categoria: expandedCategoryId === categoryId ? '' : categoryId })
  }

  // Carga los artículos de la categoría abierta (y de sus subcategorías si es
  // raíz). También cubre volver atrás o recargar con una categoría en la URL.
  const requestedRef = useRef(new Set())
  useEffect(() => {
    if (!expandedCategoryId || categories.length === 0) return
    const root = categories.find((c) => c.id === expandedCategoryId && !c.parent_id)
    const ids = [expandedCategoryId, ...(root?.children || []).map((sub) => sub.id)]
    for (const id of ids) {
      if (!requestedRef.current.has(id)) {
        requestedRef.current.add(id)
        loadCategoryItems(id)
      }
    }
  }, [expandedCategoryId, categories, loadCategoryItems])

  // ─── Category CRUD ────────────────────────────────────────────────────────

  const handleAddCategory = (parent = null) => {
    setEditingCategory(null)
    setCategoryModalParent(parent)
    setCategoryModalError('')
    setShowCategoryModal(true)
  }

  const handleEditCategory = (category) => {
    setEditingCategory(category)
    setCategoryModalParent(null)
    setCategoryModalError('')
    setShowCategoryModal(true)
  }

  const handleCloseCategoryModal = () => {
    setShowCategoryModal(false)
    setEditingCategory(null)
    setCategoryModalParent(null)
    setCategoryModalError('')
  }

  const handleSaveCategory = async (formData) => {
    if (!token || !slug) return
    setCategoryModalLoading(true)
    setCategoryModalError('')
    try {
      if (editingCategory) {
        const updated = await updateInventoryCategory(token, slug, editingCategory.id, formData)
        setCategories((prev) => prev.map((c) => {
          if (c.id === updated.id) return { ...c, ...updated }
          return {
            ...c,
            children: (c.children || []).map((sc) => sc.id === updated.id ? { ...sc, ...updated } : sc),
          }
        }))
        flash(t('inventoryPage.updateSuccess'))
      } else {
        const payload = { ...formData, parent_id: categoryModalParent?.id ?? null }
        const created = await createInventoryCategory(token, slug, payload)
        if (categoryModalParent) {
          setCategories((prev) => prev.map((c) => {
            if (c.id !== categoryModalParent.id) return c
            return { ...c, children: [...(c.children || []), created] }
          }))
        } else {
          setCategories((prev) => [...prev, { ...created, children: [] }])
        }
        flash(t('inventoryPage.createSuccess'))
      }
      handleCloseCategoryModal()
    } catch (err) {
      setCategoryModalError(err.message)
    } finally {
      setCategoryModalLoading(false)
    }
  }

  const handleDeleteCategory = async (category) => {
    if (!token || !slug || !window.confirm(t('inventoryPage.deleteCategoryConfirm', { name: category.name }))) return
    setError('')
    try {
      await deleteInventoryCategory(token, slug, category.id)
      setCategories((prev) => {
        const filtered = prev.filter((c) => c.id !== category.id)
        return filtered.map((c) => ({
          ...c,
          children: (c.children || []).filter((sc) => sc.id !== category.id),
        }))
      })
      flash(t('inventoryPage.deleteSuccess'))
    } catch (err) {
      setError(err.message)
    }
  }

  // ─── Count helpers ────────────────────────────────────────────────────────

  // Adjusts items_count on a category (and its parent if it's a subcategory)
  const adjustCount = (catId, delta) => {
    setCategories((prev) => prev.map((root) => {
      if (root.id === catId) {
        return { ...root, items_count: Math.max(0, (root.items_count ?? 0) + delta) }
      }
      const children = root.children || []
      const childIdx = children.findIndex((c) => c.id === catId)
      if (childIdx !== -1) {
        const newChildren = children.map((c, i) =>
          i === childIdx ? { ...c, items_count: Math.max(0, (c.items_count ?? 0) + delta) } : c
        )
        // Parent count also reflects subcategory items
        return {
          ...root,
          children: newChildren,
          items_count: Math.max(0, (root.items_count ?? 0) + delta),
        }
      }
      return root
    }))
  }

  // ─── Item CRUD ────────────────────────────────────────────────────────────

  const handleAddItem = (category) => {
    setEditingItem(null)
    setItemModalCategory(category)
    setItemModalError('')
    setShowItemModal(true)
  }

  const handleEditItem = (item, category) => {
    setEditingItem(item)
    setItemModalCategory(category)
    setItemModalError('')
    setShowItemModal(true)
  }

  const handleCloseItemModal = () => {
    setShowItemModal(false)
    setEditingItem(null)
    setItemModalCategory(null)
    setItemModalError('')
  }

  const handleSaveItem = async (formData) => {
    if (!token || !slug || !itemModalCategory) return
    setItemModalLoading(true)
    setItemModalError('')
    try {
      if (editingItem) {
        const updated = await updateInventoryItem(token, slug, editingItem.id, formData)
        const oldCategoryId = itemModalCategory.id
        const newCategoryId = updated.category_id ?? oldCategoryId

        if (newCategoryId !== oldCategoryId) {
          // Remove from old category list (if loaded)
          setCategoryItems((prev) => {
            const next = { ...prev }
            if (next[oldCategoryId]) {
              next[oldCategoryId] = next[oldCategoryId].filter((i) => i.id !== updated.id)
            }
            // Add to new category list (if already loaded)
            if (next[newCategoryId]) {
              next[newCategoryId] = [updated, ...next[newCategoryId]]
            }
            return next
          })
          adjustCount(oldCategoryId, -1)
          adjustCount(newCategoryId, +1)
          // Switch the visible panel to the new category
          updateUrl({ categoria: newCategoryId })
        } else {
          setCategoryItems((prev) => ({
            ...prev,
            [oldCategoryId]: (prev[oldCategoryId] || []).map((i) => i.id === updated.id ? updated : i),
          }))
        }
        flash(t('inventoryPage.updateSuccess'))
      } else {
        await createInventoryItem(token, slug, itemModalCategory.id, formData)
        adjustCount(itemModalCategory.id, +1)
        loadCategoryItems(itemModalCategory.id, 1)
        flash(t('inventoryPage.createSuccess'))
      }
      handleCloseItemModal()
    } catch (err) {
      setItemModalError(err.message)
    } finally {
      setItemModalLoading(false)
    }
  }

  const handleDeleteItem = async (item, category) => {
    if (!token || !slug || !window.confirm(t('inventoryPage.deleteItemConfirm', { name: item.name }))) return
    setError('')
    try {
      await deleteInventoryItem(token, slug, item.id)
      setCategoryItems((prev) => ({
        ...prev,
        [category.id]: (prev[category.id] || []).filter((i) => i.id !== item.id),
      }))
      adjustCount(category.id, -1)
      flash(t('inventoryPage.deleteSuccess'))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleUploadItemFile = async (item, category, file, type) => {
    if (!token || !slug) return
    try {
      const uploaded = await uploadInventoryItemFile(token, slug, item.id, file, type)
      setCategoryItems((prev) => ({
        ...prev,
        [category.id]: (prev[category.id] || []).map((i) => {
          if (i.id !== item.id) return i
          return { ...i, files: [...(i.files || []), uploaded] }
        }),
      }))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDeleteItemFile = async (item, category, fileId) => {
    if (!token || !slug) return
    try {
      await deleteInventoryItemFile(token, slug, item.id, fileId)
      setCategoryItems((prev) => ({
        ...prev,
        [category.id]: (prev[category.id] || []).map((i) => {
          if (i.id !== item.id) return i
          return { ...i, files: (i.files || []).filter((f) => f.id !== fileId) }
        }),
      }))
    } catch (err) {
      setError(err.message)
    }
  }

  const changeCategoryPage = (categoryId, page) => {
    loadCategoryItems(categoryId, page)
  }

  return {
    categories, loading, error, successMsg,
    expandedCategoryId, toggleCategory, categoryItems, categoryPagination, itemsLoading,
    changeCategoryPage, itemsPerPage,
    editingCategory, showCategoryModal, categoryModalParent, categoryModalLoading, categoryModalError,
    handleAddCategory, handleEditCategory, handleCloseCategoryModal, handleSaveCategory, handleDeleteCategory,
    editingItem, showItemModal, itemModalCategory, itemModalLoading, itemModalError,
    handleAddItem, handleEditItem, handleCloseItemModal, handleSaveItem, handleDeleteItem,
    handleUploadItemFile, handleDeleteItemFile,
  }
}
