import { useState, useEffect, useCallback } from 'react'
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

export function useInventoryCategories(association, token, t) {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Category modal
  const [editingCategory, setEditingCategory] = useState(null)
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [categoryModalParent, setCategoryModalParent] = useState(null)
  const [categoryModalLoading, setCategoryModalLoading] = useState(false)
  const [categoryModalError, setCategoryModalError] = useState('')

  // Expanded category (to show its items)
  const [expandedCategoryId, setExpandedCategoryId] = useState(null)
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

  const flash = (msg) => {
    setSuccessMsg(msg)
    setTimeout(() => setSuccessMsg(''), 3000)
  }

  const loadCategories = useCallback(() => {
    if (!association || !token) return
    setLoading(true)
    setError('')
    fetchInventoryCategories(token, association.slug)
      .then(setCategories)
      .catch((err) => { setError(err.message); setCategories([]) })
      .finally(() => setLoading(false))
  }, [association?.id, association?.slug, token])

  useEffect(() => { loadCategories() }, [loadCategories])

  const loadCategoryItems = useCallback(async (categoryId, page = 1) => {
    if (!association || !token) return
    setItemsLoading((prev) => ({ ...prev, [categoryId]: true }))
    try {
      const { items, pagination } = await fetchInventoryItems(token, association.slug, categoryId, {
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
  }, [association?.id, association?.slug, token])

  const toggleCategory = (categoryId) => {
    if (expandedCategoryId === categoryId) {
      setExpandedCategoryId(null)
    } else {
      setExpandedCategoryId(categoryId)
      if (!categoryItems[categoryId]) {
        loadCategoryItems(categoryId)
      }
      // When selecting a root category, also pre-load items for all its children
      const rootCat = categories.find((c) => c.id === categoryId && !c.parent_id)
      if (rootCat) {
        for (const sub of (rootCat.children || [])) {
          if (!categoryItems[sub.id]) {
            loadCategoryItems(sub.id)
          }
        }
      }
    }
  }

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
    if (!token || !association) return
    setCategoryModalLoading(true)
    setCategoryModalError('')
    try {
      if (editingCategory) {
        const updated = await updateInventoryCategory(token, association.slug, editingCategory.id, formData)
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
        const created = await createInventoryCategory(token, association.slug, payload)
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
    if (!token || !association || !window.confirm(t('inventoryPage.deleteCategoryConfirm', { name: category.name }))) return
    setError('')
    try {
      await deleteInventoryCategory(token, association.slug, category.id)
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
    if (!token || !association || !itemModalCategory) return
    setItemModalLoading(true)
    setItemModalError('')
    try {
      if (editingItem) {
        const updated = await updateInventoryItem(token, association.slug, editingItem.id, formData)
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
          setExpandedCategoryId(newCategoryId)
        } else {
          setCategoryItems((prev) => ({
            ...prev,
            [oldCategoryId]: (prev[oldCategoryId] || []).map((i) => i.id === updated.id ? updated : i),
          }))
        }
        flash(t('inventoryPage.updateSuccess'))
      } else {
        const created = await createInventoryItem(token, association.slug, itemModalCategory.id, formData)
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
    if (!token || !association || !window.confirm(t('inventoryPage.deleteItemConfirm', { name: item.name }))) return
    setError('')
    try {
      await deleteInventoryItem(token, association.slug, item.id)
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
    if (!token || !association) return
    try {
      const uploaded = await uploadInventoryItemFile(token, association.slug, item.id, file, type)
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
    if (!token || !association) return
    try {
      await deleteInventoryItemFile(token, association.slug, item.id, fileId)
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
