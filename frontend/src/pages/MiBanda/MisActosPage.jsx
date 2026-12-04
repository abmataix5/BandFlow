import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconCalendar } from '../../components/icons'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import { useQuery } from '../../hooks/useQuery'
import { useScrollRestoration } from '../../hooks/useScrollRestoration'
import { useUrlState } from '../../hooks/useUrlState'
import { fetchMyEvents } from '../../services/myband/myBandService'
import { EventRow } from './MiBandaParts'
import { useMbFormat } from './format'

const URL_DEFAULTS = { vista: 'proximos', filtro: 'todos' }
const FILTERS = {
  todos: () => true,
  sin_responder: (e) => e.mi_estado === 'pendiente',
  voy: (e) => e.mi_estado === 'confirmado',
  no_voy: (e) => e.mi_estado === 'rechazado',
}

/** Área del músico · Mis actos (convocatorias). */
export default function MisActosPage() {
  const { t, i18n } = useTranslation()
  const fmt = useMbFormat(i18n, t)
  const { token } = useAuth()
  const { currentAssociation } = useAssociation()
  const slug = currentAssociation?.slug
  const [url, updateUrl] = useUrlState(URL_DEFAULTS)
  const past = url.vista === 'pasados'
  const [answers, setAnswers] = useState({})

  const query = useQuery(
    slug && token ? JSON.stringify(['my-events', slug, url.vista]) : null,
    (signal) => fetchMyEvents(token, slug, url.vista, { signal }),
    null,
  )
  useScrollRestoration(!query.loading && query.data !== null)

  const events = useMemo(() => (query.data ?? []).map((e) => ({ ...e, ...answers[e.id] })), [query.data, answers])
  const filtered = past ? events : events.filter(FILTERS[url.filtro] ?? FILTERS.todos)
  const counts = Object.fromEntries(Object.entries(FILTERS).map(([key, fn]) => [key, events.filter(fn).length]))

  // Agrupados por mes, en el orden que llegan (próximos ascendente, pasados descendente).
  const months = []
  for (const event of filtered) {
    const key = event.fecha_hora.slice(0, 7)
    const group = months.at(-1)
    if (group?.key === key) group.events.push(event)
    else months.push({ key, events: [event] })
  }

  const attended = events.filter((e) => e.asisti === true).length
  const recorded = events.filter((e) => e.asisti !== null).length

  return (
    <div className="mb-page">
      <div className="mb-page-head">
        <h2 className="mb-sr-only">{t('myBand.nav.events')}</h2>
        <div className="mb-segmented" role="tablist">
          {['proximos', 'pasados'].map((v) => (
            <button key={v} type="button" role="tab" aria-selected={url.vista === v} className={url.vista === v ? 'is-active' : ''}
              onClick={() => updateUrl({ vista: v, filtro: 'todos' })}>
              {v === 'proximos' ? t('myBand.upcoming') : t('myBand.past')}
            </button>
          ))}
        </div>
      </div>

      {!past && events.length > 0 && (
        <div className="mb-chips" role="group" aria-label={t('myBand.filter')}>
          {Object.keys(FILTERS).map((key) => (
            <button key={key} type="button" className={`mb-chip ${url.filtro === key ? 'is-active' : ''} ${key === 'sin_responder' && counts[key] > 0 ? 'has-alert' : ''}`}
              onClick={() => updateUrl({ filtro: key })}>
              {t(`myBand.filters.${key}`)} <span>{counts[key]}</span>
            </button>
          ))}
        </div>
      )}

      {past && recorded > 0 && (
        <p className="mb-summary-line">{t('myBand.pastSummary', { attended, total: recorded, pct: Math.round((attended / recorded) * 100) })}</p>
      )}

      {query.error && <div className="mb-error-box">{query.error}</div>}

      {!query.data ? (
        <div className="mb-skeleton"><div /><div /><div /></div>
      ) : filtered.length === 0 ? (
        <section className="mb-card mb-empty">
          <span className="mb-card-icon" aria-hidden><IconCalendar /></span>
          <p>{past ? t('myBand.noPast') : url.filtro === 'todos' ? t('myBand.noUpcomingDesc') : t('myBand.noneWithFilter')}</p>
        </section>
      ) : (
        months.map((group) => (
          <section key={group.key} className="mb-month">
            <h2 className="mb-month-title mb-capitalize">{fmt.month(`${group.key}-01`)}</h2>
            <div className="mb-list">
              {group.events.map((event) => (
                <EventRow key={event.id} event={event} onAnswered={(u) => setAnswers((prev) => ({ ...prev, [u.id]: u }))} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  )
}
