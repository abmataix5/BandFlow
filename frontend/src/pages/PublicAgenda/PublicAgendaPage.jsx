import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { format, parseISO } from 'date-fns'
import {
  IconBus,
  IconCar,
  IconChevronDown,
  IconClock,
  IconClose,
  IconDocument,
  IconPin,
  IconSearch,
  IconShirt,
  IconUsers,
} from '../../components/icons'
import InstrumentIcon from '../../components/InstrumentIcon/InstrumentIcon'
import LanguageSelector from '../../components/LanguageSelector/LanguageSelector'
import Logo from '../../components/Logo'
import { useQuery } from '../../hooks/useQuery'
import { useUrlState } from '../../hooks/useUrlState'
import { fetchPublicAgenda } from '../../services/public/publicService'
import { getDateFnsLocale } from '../../utils/date'
import { eventTypeLabel, transportLabel, uniformLabel } from '../../utils/eventLabels'
import { compareBySurname, compareInstruments } from '../../utils/instrumentOrder'
import { getInitials } from '../../utils/text'
import './PublicAgendaPage.scss'

const normalize = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const fullName = (m) => `${m.first_name ?? ''} ${m.last_name ?? ''}`.trim()
const surnameFirst = (m) => (m.last_name ? `${m.last_name}, ${m.first_name ?? ''}` : m.first_name ?? '')

function matchesName(musician, search) {
  const haystack = normalize(`${musician.first_name} ${musician.last_name}`)
  return normalize(search).split(/\s+/).filter(Boolean).every((term) => haystack.includes(term))
}

function bySection(musicians) {
  const sections = new Map()
  ;[...musicians]
    .sort((a, b) => compareInstruments(a.instrument, b.instrument) || compareBySurname(a, b))
    .forEach((m) => {
      const key = m.instrument?.name ?? '—'
      if (!sections.has(key)) sections.set(key, { key, instrument: m.instrument, members: [] })
      sections.get(key).members.push(m)
    })
  return [...sections.values()]
}

function PublicEvent({ event, search, locale }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const date = parseISO(event.fecha_hora)
  const noTime = format(date, 'HH:mm') === '00:00'
  const uniform = uniformLabel(event.uniforme, t, event.uniforme_personalizado)
  const transport = transportLabel(event.transporte, t)
  const sections = useMemo(() => bySection(event.musicos), [event.musicos])
  const found = search ? event.musicos.filter((m) => matchesName(m, search)) : []
  const expanded = open || found.length > 0
  const panelId = `pa-lineup-${event.id}`
  // La hora sin confirmar ya se indica arriba; no se repite en la descripción.
  const description = (event.descripcion || '').split('\n').filter((l) => !/^hora per confirmar$/i.test(l.trim())).join('\n').trim()

  return (
    <article className="pa-event">
      <div className="pa-event-main">
        <div className="pa-date" aria-hidden>
          <span>{format(date, 'EEE', { locale }).replace('.', '')}</span>
          <strong>{format(date, 'd')}</strong>
          <span>{format(date, 'MMM', { locale }).replace('.', '')}</span>
        </div>
        <div className="pa-event-body">
          <span className={`pa-type pa-type--${event.tipo}`}>{eventTypeLabel(event, t)}</span>
          <h3 className="pa-event-title">{event.nombre}</h3>
          <p className="pa-sr">{format(date, "EEEE d 'de' MMMM yyyy", { locale })}</p>
          <ul className="pa-facts">
            <li className={noTime ? 'is-warning' : ''}>
              <IconClock aria-hidden />
              {noTime ? t('eventsPage.timeTbc') : format(date, 'HH:mm')}
            </li>
            {event.lugar && <li><IconPin aria-hidden />{event.lugar}</li>}
            {uniform && <li><IconShirt aria-hidden />{uniform}</li>}
            {transport && event.transporte !== 'sin' && (
              <li>{event.transporte === 'bus' ? <IconBus aria-hidden /> : <IconCar aria-hidden />}{transport}</li>
            )}
          </ul>
          {description && (
            <p className="pa-desc"><IconDocument aria-hidden /><span>{description}</span></p>
          )}
          {found.length > 0 && (
            <p className="pa-found">
              {t('publicAgenda.youreIn', { names: found.map(fullName).join(', ') })}
            </p>
          )}
        </div>
      </div>

      {event.musicos.length > 0 && (
        <>
          <button
            type="button"
            className="pa-toggle"
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={() => setOpen((v) => !v)}
          >
            <IconUsers aria-hidden />
            <span>{t('publicAgenda.lineup', { count: event.musicos.length })}</span>
            <IconChevronDown className={`pa-chevron ${expanded ? 'is-open' : ''}`} aria-hidden />
          </button>
          {expanded && (
            <div id={panelId} className="pa-lineup">
              {sections.map((section) => (
                <section key={section.key} className="pa-section">
                  <h4>
                    {section.instrument && <InstrumentIcon family={section.instrument.family} className="pa-section-icon" />}
                    {section.instrument?.name ?? t('membersPage.noInstrument')}
                    <span>{section.members.length}</span>
                  </h4>
                  <ul>
                    {section.members.map((m, i) => {
                      const hit = search && matchesName(m, search)
                      return (
                        <li key={`${m.last_name}-${m.first_name}-${i}`} className={hit ? 'is-hit' : ''}>
                          <span>{surnameFirst(m)}</span>
                          <span className="pa-extra">
                            {m.nota && <span className="pa-note">{m.nota}</span>}
                            {m.conductor && <IconCar aria-label={t('publicAgenda.drives')} />}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </article>
  )
}

/** Agenda pública de una banda: actos y quién va. Sin datos económicos. */
export default function PublicAgendaPage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const locale = getDateFnsLocale(i18n.language)
  const [url, updateUrl] = useUrlState({ vista: 'proximos', nombre: '' })
  const past = url.vista === 'pasados'
  const [search, setSearch] = useState(url.nombre)

  const query = useQuery(JSON.stringify(['public', slug, url.vista]), (signal) => fetchPublicAgenda(slug, past ? 'pasados' : 'proximos', { signal }), null)
  const data = query.data
  const association = data?.association

  const events = useMemo(() => {
    const list = data?.events ?? []
    return search.trim() ? list.filter((e) => e.musicos.some((m) => matchesName(m, search))) : list
  }, [data, search])

  const months = []
  for (const event of events) {
    const key = event.fecha_hora.slice(0, 7)
    if (months.at(-1)?.key === key) months.at(-1).events.push(event)
    else months.push({ key, events: [event] })
  }

  const setSearchValue = (value) => {
    setSearch(value)
    updateUrl({ nombre: value.trim() })
  }

  if (query.error && !data) {
    return (
      <div className="pa-page">
        <div className="pa-notfound" role="alert">
          <Logo size={40} />
          <h1>{t('publicAgenda.notFoundTitle')}</h1>
          <p>{t('publicAgenda.notFoundDesc')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="pa-page">
      <title>{association ? `${association.name} · ${t('publicAgenda.title')}` : t('publicAgenda.title')}</title>
      <meta name="robots" content="noindex" />

      <header className="pa-hero">
        <div className="pa-hero-inner">
          <div className="pa-hero-top">
            <span className="pa-brand"><Logo size={26} tone="light" /></span>
            <LanguageSelector />
          </div>
          <div className="pa-identity">
            <span className="pa-logo" aria-hidden>
              {association?.logo ? <img src={association.logo} alt="" /> : getInitials(association?.name ?? '')}
            </span>
            <div>
              <p className="pa-eyebrow">{t('publicAgenda.title')}</p>
              <h1 className="pa-title">{association?.name ?? '…'}</h1>
              {(association?.type || association?.city) && (
                <p className="pa-subtitle">{[association.type, association.city].filter(Boolean).join(' · ')}</p>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="pa-main">
        <div className="pa-toolbar">
          <div className="pa-tabs" role="group" aria-label={t('publicAgenda.title')}>
            {['proximos', 'pasados'].map((v) => (
              <button key={v} type="button" aria-pressed={url.vista === v} className={url.vista === v ? 'is-active' : ''} onClick={() => updateUrl({ vista: v })}>
                {v === 'proximos' ? t('publicAgenda.upcoming') : t('publicAgenda.past')}
              </button>
            ))}
          </div>
          <div className="pa-search">
            <IconSearch aria-hidden className="pa-search-icon" />
            <label htmlFor="pa-search" className="pa-sr">{t('publicAgenda.searchLabel')}</label>
            <input
              id="pa-search"
              type="search"
              value={search}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder={t('publicAgenda.searchPlaceholder')}
              autoComplete="off"
            />
            {search && (
              <button type="button" className="pa-search-clear" onClick={() => setSearchValue('')} aria-label={t('membersPage.searchClear')}>
                <IconClose aria-hidden />
              </button>
            )}
          </div>
        </div>

        <p className="pa-count" aria-live="polite">
          {data ? (search.trim() ? t('publicAgenda.foundCount', { count: events.length, name: search.trim() }) : t('publicAgenda.eventsCount', { count: events.length })) : ''}
        </p>

        {!data ? (
          <div className="pa-skeleton" aria-busy="true"><div /><div /><div /></div>
        ) : events.length === 0 ? (
          <div className="pa-empty">
            <p>{search.trim() ? t('publicAgenda.noneForName') : past ? t('publicAgenda.noPast') : t('publicAgenda.noUpcoming')}</p>
          </div>
        ) : (
          months.map((month) => (
            <section key={month.key} className="pa-month" aria-labelledby={`pa-m-${month.key}`}>
              <h2 id={`pa-m-${month.key}`} className="pa-month-title">
                {format(parseISO(`${month.key}-01`), 'MMMM yyyy', { locale })}
              </h2>
              <div className="pa-grid">
                {month.events.map((event) => <PublicEvent key={event.id} event={event} search={search.trim()} locale={locale} />)}
              </div>
            </section>
          ))
        )}
      </main>

      <footer className="pa-footer">
        <span>{t('publicAgenda.footer')}</span>
        <Logo size={20} />
      </footer>
    </div>
  )
}
