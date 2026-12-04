import { useState, useEffect } from 'react'
import { fetchMembers, fetchJoinRequests } from '../services/associations/associationService'
import { fetchEvents } from '../services/events/eventService'
import { fetchInventoryInstruments } from '../services/inventory/inventoryService'
import { canManage } from '../utils/roles'

const EMPTY = {
  activeMembers: null,
  totalMembers: null,
  pendingRequests: null,
  upcomingCount: null,
  upcomingEvents: [],
  instruments: null,
}

/**
 * Datos del panel de inicio. Cada bloque se carga por separado: si uno falla,
 * el resto del panel sigue mostrándose.
 */
export function useDashboardSummary(association, token) {
  const [result, setResult] = useState({ slug: null, data: EMPTY })
  const slug = association?.slug ?? null
  const isManager = canManage(association)

  useEffect(() => {
    if (!slug || !token) return undefined

    const controller = new AbortController()
    const options = { signal: controller.signal }

    Promise.allSettled([
      fetchMembers(token, slug, { per_page: 15 }, options),
      isManager ? fetchJoinRequests(token, slug, 'pending', options) : Promise.resolve([]),
      fetchEvents(token, slug, { filter: 'activos', per_page: 15 }, options),
      fetchInventoryInstruments(token, slug, { per_page: 1 }, options),
    ]).then(([members, requests, events, instruments]) => {
      if (controller.signal.aborted) return

      const summary = members.value?.summary
      setResult({
        slug,
        data: {
          activeMembers: summary?.active ?? null,
          totalMembers: summary ? summary.active + summary.inactive + summary.on_leave : null,
          pendingRequests: requests.value?.length ?? null,
          upcomingCount: events.value?.pagination?.total ?? null,
          upcomingEvents: events.value?.events?.slice(0, 5) ?? [],
          instruments: instruments.value?.pagination?.total ?? null,
        },
      })
    })

    return () => controller.abort()
  }, [slug, token, isManager])

  const loaded = result.slug === slug

  return { ...(loaded ? result.data : EMPTY), loading: Boolean(slug) && !loaded }
}
