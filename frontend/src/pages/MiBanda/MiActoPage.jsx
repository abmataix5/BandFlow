import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  IconArrowLeft,
  IconBus,
  IconCalendar,
  IconCar,
  IconCash,
  IconClock,
  IconDocument,
  IconNote,
  IconPin,
  IconScore,
  IconMusicBook,
  IconShirt,
  IconUsers,
} from '../../components/icons'
import InstrumentIcon from '../../components/InstrumentIcon/InstrumentIcon'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import { useBackNavigation } from '../../hooks/useBackNavigation'
import { useQuery } from '../../hooks/useQuery'
import { fetchMyEvent } from '../../services/myband/myBandService'
import { eventTypeLabel, mapsUrl, transportLabel, uniformLabel } from '../../utils/eventLabels'
import { compareBySurname, compareInstruments } from '../../utils/instrumentOrder'
import { downloadEventIcs } from '../../utils/ics'
import { DateBlock, RsvpButtons, StatusBadge } from './MiBandaParts'
import { timeUnknown, useMbFormat } from './format'

/** Agrupa a los músicos que van por sección, en el orden de la banda. */
function groupBySection(musicians) {
  const sections = new Map()
  ;[...musicians]
    .map((m) => ({ ...m, instrument: m.instrumento ? { name: m.instrumento, family: m.familia } : null }))
    .sort((a, b) => compareInstruments(a.instrument, b.instrument) || compareBySurname(a, b))
    .forEach((m) => {
      const key = m.instrumento ?? '—'
      if (!sections.has(key)) sections.set(key, { key, instrument: m.instrument, members: [] })
      sections.get(key).members.push(m)
    })
  return [...sections.values()]
}

const surnameFirst = (m) => (m.last_name && m.first_name ? `${m.last_name}, ${m.first_name}` : m.nombre)

/** Área del músico · Detalle de un acto. */
export default function MiActoPage() {
  const { eventId } = useParams()
  const { t, i18n } = useTranslation()
  const fmt = useMbFormat(i18n, t)
  const { token } = useAuth()
  const { currentAssociation } = useAssociation()
  const slug = currentAssociation?.slug
  const goBack = useBackNavigation('/mi-banda/actos')
  const [override, setOverride] = useState(null)

  const query = useQuery(
    slug && token ? JSON.stringify(['my-event', slug, eventId]) : null,
    (signal) => fetchMyEvent(token, slug, eventId, { signal }),
    null,
  )

  // Tras responder se actualiza mi estado y la lista de quién va.
  const event = useMemo(() => {
    if (!query.data) return null
    if (!override) return query.data
    return { ...query.data, ...override, musicos: query.data.musicos.map((m) => (m.yo ? { ...m, estado: override.mi_estado } : m)) }
  }, [query.data, override])

  const going = useMemo(() => (event ? groupBySection(event.musicos.filter((m) => m.estado !== 'rechazado')) : []), [event])
  const declined = useMemo(() => (event ? event.musicos.filter((m) => m.estado === 'rechazado').sort(compareBySurname) : []), [event])

  if (query.error) {
    return (
      <div className="mb-page">
        <button type="button" className="mb-back" onClick={goBack}><IconArrowLeft aria-hidden />{t('myBand.back')}</button>
        <div className="mb-error-box" role="alert">{query.error}</div>
      </div>
    )
  }
  if (!event) return <div className="mb-skeleton"><div /><div /><div /></div>

  const uniform = uniformLabel(event.uniforme, t, event.uniforme_texto)
  const transport = transportLabel(event.transporte, t)
  const share = event.mi_cobro
  const confirmed = event.musicos.filter((m) => m.estado === 'confirmado').length
  const noTime = timeUnknown(event.fecha_hora)

  return (
    <div className="mb-page">
      <button type="button" className="mb-back" onClick={goBack}><IconArrowLeft aria-hidden />{t('myBand.back')}</button>

      <header className="mb-detail-head">
        <DateBlock iso={event.fecha_hora} muted={event.pasado} highlight={!event.pasado} />
        <div className="mb-detail-head-text">
          <div className="mb-detail-tags">
            <span className={`mb-type mb-type--${event.tipo}`}>{eventTypeLabel(event, t)}</span>
            <StatusBadge event={event} />
            {event.conductor && <span className="mb-badge mb-badge--info"><IconCar aria-hidden />{t('myBand.youDrive')}</span>}
          </div>
          <h2 className="mb-detail-title">{event.nombre}</h2>
          <p className="mb-detail-when">
            <span className="mb-capitalize">{fmt.long(event.fecha_hora)}</span>
            {' · '}
            {noTime ? <strong className="mb-warn-text">{t('eventsPage.timeTbc')}</strong> : <strong>{fmt.time(event.fecha_hora)}</strong>}
            {event.lugar && <> · {event.lugar}</>}
          </p>
        </div>
      </header>

      <div className="mb-detail-grid">
        <div className="mb-detail-main">
          {!event.pasado ? (
            <section className="mb-card mb-answer" aria-labelledby="mb-answer-title">
              <h3 id="mb-answer-title" className="mb-card-title">{t('myBand.yourAnswer')}</h3>
              <RsvpButtons event={event} onAnswered={setOverride} />
              {event.indicacion && (
                <p className="mb-indication">
                  <IconNote aria-hidden />
                  <span>{t('myBand.directionSays')} <strong>{event.indicacion}</strong></span>
                </p>
              )}
            </section>
          ) : (
            <section className={`mb-card mb-attended ${event.asisti === true ? 'is-ok' : event.asisti === false ? 'is-no' : ''}`}>
              <h3 className="mb-card-title">
                {event.asisti === true ? t('myBand.youAttended') : event.asisti === false ? t('myBand.youMissed') : t('myBand.noRollCallDesc')}
              </h3>
            </section>
          )}

          <section className="mb-card" aria-labelledby="mb-details-title">
            <h3 id="mb-details-title" className="mb-card-title">{t('myBand.details')}</h3>
            <dl className="mb-facts">
              <div>
                <dt><IconClock aria-hidden />{t('myBand.time')}</dt>
                <dd>{noTime ? t('eventsPage.timeTbc') : fmt.time(event.fecha_hora)}</dd>
              </div>
              {event.lugar && (
                <div>
                  <dt><IconPin aria-hidden />{t('myBand.meetingPoint')}</dt>
                  <dd>{event.lugar} <a href={mapsUrl(event.lugar)} target="_blank" rel="noreferrer" className="mb-inline-link">{t('myBand.openMap')}</a></dd>
                </div>
              )}
              {uniform && <div><dt><IconShirt aria-hidden />{t('eventsPage.uniforme')}</dt><dd>{uniform}</dd></div>}
              {transport && (
                <div>
                  <dt>{event.transporte === 'bus' ? <IconBus aria-hidden /> : <IconCar aria-hidden />}{t('eventsPage.transporte')}</dt>
                  <dd>{transport}{event.conductor && ` · ${t('myBand.youDrive')}`}</dd>
                </div>
              )}
              {event.programa && (
                <div><dt><IconMusicBook aria-hidden />{t('repertoire.eventProgram')}</dt><dd><Link to={`/mi-banda/partituras?repertorio=${event.programa.id}`}>{event.programa.nombre} · {t('repertoire.seeMyParts')}</Link></dd></div>
              )}
              {event.repertorio && (
                <div><dt><IconScore aria-hidden />{t('myBand.repertoire')}</dt><dd>{event.repertorio === 'completo' ? t('myBand.fullRepertoire') : event.repertorio}</dd></div>
              )}
              {event.descripcion && <div className="is-wide"><dt><IconDocument aria-hidden />{t('myBand.notes')}</dt><dd className="mb-pre">{event.descripcion}</dd></div>}
            </dl>
            {!event.pasado && (
              <div className="mb-card-actions">
                <button type="button" className="fb-btn fb-btn--secondary fb-btn--sm" onClick={() => downloadEventIcs({ ...event, association: currentAssociation.name })}>
                  <IconCalendar aria-hidden />{t('myBand.addToCalendar')}
                </button>
                {event.lugar && (
                  <a href={mapsUrl(event.lugar)} target="_blank" rel="noreferrer" className="fb-btn fb-btn--secondary fb-btn--sm">
                    <IconPin aria-hidden />{t('myBand.howToGet')}
                  </a>
                )}
              </div>
            )}
          </section>

          {share && (
            <section className="mb-card mb-share">
              <h3 className="mb-card-title"><IconCash aria-hidden />{t('myBand.yourShare')}</h3>
              <strong className="mb-share-amount">{fmt.eur(share.total)}</strong>
              <p className="mb-hint">
                {share.origen === 'paga' ? t('myBand.shareFromPayout', { name: share.paga?.nombre }) : t('myBand.shareEstimated')}
                {share.coche > 0 && ` ${t('myBand.includesCar', { amount: fmt.eur(share.coche) })}`}
              </p>
              {share.origen === 'paga' && <Link to="/mi-banda/pagas" className="mb-inline-link">{t('myBand.seeMyPayouts')}</Link>}
            </section>
          )}
        </div>

        <aside className="mb-detail-side">
          <section className="mb-card" aria-labelledby="mb-lineup-title">
            <div className="mb-card-head-row">
              <h3 id="mb-lineup-title" className="mb-card-title"><IconUsers aria-hidden />{t('myBand.whoIsGoing')}</h3>
              <span className="mb-count-pill">{t('myBand.confirmedOf', { confirmed, total: event.musicos.length })}</span>
            </div>
            {going.map((section) => (
              <div key={section.key} className="mb-lineup">
                <h4>
                  {section.instrument && <InstrumentIcon family={section.instrument.family} className="mb-lineup-icon" />}
                  {section.instrument ? section.instrument.name : t('membersPage.noInstrument')}
                  <span>{section.members.length}</span>
                </h4>
                <ul>
                  {section.members.map((m) => (
                    <li key={m.id} className={`${m.yo ? 'is-me' : ''} ${m.estado === 'pendiente' ? 'is-pending' : ''}`}>
                      <span className="mb-lineup-name">{surnameFirst(m)}{m.yo && <span className="mb-you">{t('myBand.you')}</span>}</span>
                      <span className="mb-lineup-extra">
                        {m.nota && <span className="mb-lineup-note">{m.nota}</span>}
                        {m.conductor && <IconCar aria-label={t('myBand.drives')} />}
                        {m.estado === 'pendiente' && <span className="mb-muted">{t('myBand.toAnswer')}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {declined.length > 0 && (
              <div className="mb-lineup mb-lineup--declined">
                <h4>{t('myBand.lineup.rechazado')}<span>{declined.length}</span></h4>
                <ul>
                  {declined.map((m) => (
                    <li key={m.id} className={m.yo ? 'is-me' : ''}>
                      <span className="mb-lineup-name">{surnameFirst(m)}{m.yo && <span className="mb-you">{t('myBand.you')}</span>}</span>
                      <span className="mb-lineup-extra mb-muted">{m.instrumento}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
