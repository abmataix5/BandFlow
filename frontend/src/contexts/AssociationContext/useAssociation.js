import { useContext } from 'react'
import { AssociationContext } from './AssociationContext'

export function useAssociation() {
  const ctx = useContext(AssociationContext)
  if (!ctx) throw new Error('useAssociation debe usarse dentro de AssociationProvider')
  return ctx
}
