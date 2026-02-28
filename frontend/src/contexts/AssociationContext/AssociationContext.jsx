import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useAuth } from '../AuthContext'
import { fetchAssociations, createAssociation as apiCreateAssociation, updateAssociation as apiUpdateAssociation } from '../../services/associations'

const AssociationContext = createContext(null)
const CURRENT_ASSOCIATION_KEY = 'flowband_current_association'

export function AssociationProvider({ children }) {
  const { user, token } = useAuth()
  const [associations, setAssociations] = useState([])
  const [currentAssociation, setCurrentAssociationState] = useState(null)
  const [loading, setLoading] = useState(true)

  const adminAssociations = associations.filter((a) => ['admin', 'owner'].includes(a.role))

  const setCurrentAssociation = useCallback((assoc) => {
    setCurrentAssociationState(assoc)
    if (assoc) {
      localStorage.setItem(CURRENT_ASSOCIATION_KEY, JSON.stringify({ id: assoc.id, slug: assoc.slug }))
    } else {
      localStorage.removeItem(CURRENT_ASSOCIATION_KEY)
    }
  }, [])

  const loadAssociations = useCallback(async () => {
    if (!token) return
    try {
      const data = await fetchAssociations(token)
      setAssociations(data)
      return data
    } catch {
      setAssociations([])
      return []
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    if (!user || !token) {
      setAssociations([])
      setCurrentAssociationState(null)
      setLoading(false)
      return
    }
    setLoading(true)
    loadAssociations().then((data) => {
      if (!data || data.length === 0) return
      const stored = localStorage.getItem(CURRENT_ASSOCIATION_KEY)
      if (stored) {
        try {
          const { id, slug } = JSON.parse(stored)
          const found = data.find((a) => a.id === id || a.slug === slug)
          if (found) {
            setCurrentAssociationState(found)
            return
          }
        } catch {}
      }
      const firstAdmin = data.find((a) => ['admin', 'owner'].includes(a.role)) || data[0]
      if (firstAdmin) setCurrentAssociationState(firstAdmin)
    })
  }, [user?.id, token, loadAssociations])

  const { refreshUser } = useAuth()

  const createAndSelect = useCallback(
    async (data, tokenOverride = null) => {
      const t = tokenOverride ?? token
      if (!t) throw new Error('No hay sesión')
      const assoc = await apiCreateAssociation(t, data)
      const newList = [...associations, assoc]
      setAssociations(newList)
      setCurrentAssociation(assoc)
      await refreshUser()
      return assoc
    },
    [token, associations, setCurrentAssociation, refreshUser]
  )

  const updateAndRefresh = useCallback(
    async (idOrSlug, data) => {
      if (!token) throw new Error('No hay sesión')
      const assoc = await apiUpdateAssociation(token, idOrSlug, data)
      setAssociations((prev) => prev.map((a) => (a.id === assoc.id || a.slug === assoc.slug ? assoc : a)))
      setCurrentAssociationState((prev) => (prev && (prev.id === assoc.id || prev.slug === assoc.slug) ? assoc : prev))
      return assoc
    },
    [token]
  )

  const value = {
    associations,
    adminAssociations,
    currentAssociation,
    setCurrentAssociation,
    loading,
    loadAssociations,
    createAssociation: createAndSelect,
    updateAssociation: updateAndRefresh,
    hasAdminAssociation: adminAssociations.length > 0,
  }

  return (
    <AssociationContext.Provider value={value}>{children}</AssociationContext.Provider>
  )
}

export function useAssociation() {
  const ctx = useContext(AssociationContext)
  if (!ctx) throw new Error('useAssociation debe usarse dentro de AssociationProvider')
  return ctx
}
