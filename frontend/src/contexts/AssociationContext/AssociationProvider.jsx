import { useState, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '../AuthContext'
import {
  fetchAssociations,
  createAssociation as apiCreateAssociation,
  updateAssociation as apiUpdateAssociation,
} from '../../services/associations'
import { canAccessPanel } from '../../utils/roles'
import { AssociationContext } from './AssociationContext'

const CURRENT_ASSOCIATION_KEY = 'flowband_current_association'
const EMPTY_LIST = []

function readStoredSelection() {
  try {
    return JSON.parse(localStorage.getItem(CURRENT_ASSOCIATION_KEY)) || null
  } catch {
    return null
  }
}

function storeSelection(association) {
  try {
    if (association) {
      localStorage.setItem(CURRENT_ASSOCIATION_KEY, JSON.stringify({ id: association.id, slug: association.slug }))
    } else {
      localStorage.removeItem(CURRENT_ASSOCIATION_KEY)
    }
  } catch {
    // Sin almacenamiento la selección no se recuerda entre visitas.
  }
}

/** Última asociación usada; si no, la primera que el usuario administra. */
function pickInitial(associations) {
  const stored = readStoredSelection()
  const remembered = stored && associations.find((a) => a.id === stored.id || a.slug === stored.slug)
  return (remembered || associations.find(canAccessPanel) || associations[0])?.id ?? null
}

export function AssociationProvider({ children }) {
  const { token, refreshUser } = useAuth()

  // Los datos se guardan junto al token con el que se cargaron: al cambiar de
  // sesión dejan de ser válidos sin necesidad de resetear nada en un efecto.
  const [state, setState] = useState({ token: null, associations: EMPTY_LIST, currentId: null })

  const isLoaded = Boolean(token) && state.token === token
  const associations = isLoaded ? state.associations : EMPTY_LIST
  const currentId = isLoaded ? state.currentId : null
  const loading = Boolean(token) && !isLoaded

  const applyList = useCallback((activeToken, list) => {
    setState((prev) => ({
      token: activeToken,
      associations: list,
      currentId:
        prev.token === activeToken && list.some((a) => a.id === prev.currentId) ? prev.currentId : pickInitial(list),
    }))
  }, [])

  useEffect(() => {
    if (!token) return undefined

    const controller = new AbortController()
    fetchAssociations(token, { signal: controller.signal })
      .then((list) => applyList(token, list))
      .catch((error) => {
        if (error.name !== 'AbortError') applyList(token, EMPTY_LIST)
      })

    return () => controller.abort()
  }, [token, applyList])

  /** Recarga manual de la lista (p. ej. tras aceptar una invitación). */
  const loadAssociations = useCallback(async () => {
    if (!token) return EMPTY_LIST
    try {
      const list = await fetchAssociations(token)
      applyList(token, list)
      return list
    } catch {
      return EMPTY_LIST
    }
  }, [token, applyList])

  const setCurrentAssociation = useCallback((association) => {
    storeSelection(association)
    setState((prev) => ({ ...prev, currentId: association?.id ?? null }))
  }, [])

  const createAssociation = useCallback(
    async (data, tokenOverride = null) => {
      const activeToken = tokenOverride ?? token
      if (!activeToken) throw new Error('No hay sesión')

      const association = await apiCreateAssociation(activeToken, data)
      storeSelection(association)
      setState((prev) => ({
        token: activeToken,
        associations: [...(prev.token === activeToken ? prev.associations : EMPTY_LIST), association],
        currentId: association.id,
      }))
      // Crear una asociación convierte al usuario en administrador.
      await refreshUser(activeToken)
      return association
    },
    [token, refreshUser],
  )

  const updateAssociation = useCallback(
    async (idOrSlug, data) => {
      if (!token) throw new Error('No hay sesión')

      const association = await apiUpdateAssociation(token, idOrSlug, data)
      setState((prev) => ({
        ...prev,
        associations: prev.associations.map((a) => (a.id === association.id ? association : a)),
      }))
      return association
    },
    [token],
  )

  const value = useMemo(() => {
    // Asociaciones con acceso al panel: gestión o tesorería.
    const adminAssociations = associations.filter(canAccessPanel)

    return {
      associations,
      adminAssociations,
      currentAssociation: associations.find((a) => a.id === currentId) ?? null,
      setCurrentAssociation,
      loading,
      loadAssociations,
      createAssociation,
      updateAssociation,
      hasAdminAssociation: adminAssociations.length > 0,
    }
  }, [associations, currentId, loading, setCurrentAssociation, loadAssociations, createAssociation, updateAssociation])

  return <AssociationContext.Provider value={value}>{children}</AssociationContext.Provider>
}
