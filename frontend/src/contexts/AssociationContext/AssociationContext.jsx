import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useAuth } from '../AuthContext'
import { fetchAssociations, createAssociation as apiCreateAssociation, joinAssociation as apiJoinAssociation } from '../../services/associations'

const AssociationContext = createContext(null)
const CURRENT_ASSOCIATION_KEY = 'flowband_current_association'

export function AssociationProvider({ children }) {
  const { user, token } = useAuth()
  const [associations, setAssociations] = useState([])
  const [currentAssociation, setCurrentAssociationState] = useState(null)
  const [loading, setLoading] = useState(true)

  const adminAssociations = associations.filter((a) => a.role === 'admin')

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
      const firstAdmin = data.find((a) => a.role === 'admin') || data[0]
      if (firstAdmin) setCurrentAssociationState(firstAdmin)
    })
  }, [user?.id, token, loadAssociations])

  const { refreshUser } = useAuth()

  const createAndSelect = useCallback(
    async (name, slug) => {
      const assoc = await apiCreateAssociation(token, { name, slug })
      const newList = [...associations, assoc]
      setAssociations(newList)
      setCurrentAssociation(assoc)
      await refreshUser()
      return assoc
    },
    [token, associations, setCurrentAssociation, refreshUser]
  )

  const joinWithCode = useCallback(
    async (code) => {
      const assoc = await apiJoinAssociation(token, code)
      const newList = [...associations, assoc]
      setAssociations(newList)
      setCurrentAssociation(assoc)
      await refreshUser()
      return assoc
    },
    [token, associations, setCurrentAssociation, refreshUser]
  )

  const value = {
    associations,
    adminAssociations,
    currentAssociation,
    setCurrentAssociation,
    loading,
    loadAssociations,
    createAssociation: createAndSelect,
    joinAssociation: joinWithCode,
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
