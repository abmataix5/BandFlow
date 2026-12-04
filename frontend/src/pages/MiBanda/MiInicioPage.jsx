import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconArrowRight, IconBell, IconCalendar, IconCash, IconPin, IconTrumpet } from '../../components/icons'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import { fromHere } from '../../hooks/useBackNavigation'
import { useQuery } from '../../hooks/useQuery'
import { fetchMyHome } from '../../services/myband/myBandService'
import { eventTypeLabel, mapsUrl } from '../../utils/eventLabels'
import { downloadEventIcs } from '../../utils/ics'
import { DateBlock, EventRow, RsvpButtons, StatusBadge } from './MiBandaParts'
import { timeUnknown, useMbFormat } from './format'

/** Área del músico · Inicio. */
export default function MiInicioPage() {
  const { t, i18n } = useTranslation()
  const fmt = useMbFormat(i18n, t)
  const location = useLocation()
  const { token, user } = useAuth()
  const { currentAssociation } = useAssociation()
  const slug = currentAssociation?.slug
  // Respuestas dadas en esta pantalla, para no recargar todo tras cada clic.
  const [answers, setAnswers] = useState({})

  const query = useQuery(slug && token ? `me:${slug}` : null, (signal) => fetchMyHome(token, slug, { signal }), null)

  if (query.error) return <div className="mb-error-box">{query.error}</div>
  if (!query.data) return <div className="mb-skeleton"><div /><div /><div /></div>

  const { home, member } = query.data
  const withAnswer = (event) => (event ? { ...event, ...answers[event.id] } : event)
  const next = withAnswer(home.proximo)
  const upcoming = home.proximos.slice(1).map(withAnswer)
  const pending = home.proximos.map(withAnswer).filter((e) => e.mi_estado === 'pendiente').length
  const onAnswered = (updated) => setAnswers((prev) => ({ ...prev, [updated.id]: updated }))
  const attendance = home.asistencia
  const money = home.dinero
  const firstName = member.first_name || user?.first_name || member.name

  return (
    <div className="mb-page">
      <section className="mb-hero">
        <p className="mb-hero-eyebrow">{currentAssociation.name}</p>
        <h2 className="mb-hero-title">{t('myBand.hello', { name: firstName })}</h2>
        <p className="mb-hero-sub">
          {next
            ? t('myBand.nextIn', { when: fmt.when(next.fecha_hora).toLowerCase(), name: next.nombre })
            : t('myBand.noUpcoming')}
        </p>
        <dl className="mb-hero-stats">
          <div>
            <dt>{t('myBand.attendanceSeason')}</dt>
            <dd>{attendance.porcentaje != null ? `${attendance.porcentaje} %` : '—'}</dd>
          </div>
          <div>
            <dt>{t('myBand.actsPlayed')}</dt>
            <dd>{attendance.asistidos}</dd>
          </div>
          <div>
            <dt>{t('myBand.receivedThisYear')}</dt>
            <dd>{fmt.eur(money.recibido)}</dd>
          </div>
        </dl>
      </section>

      <div className="mb-home-grid">
      <div className="mb-home-main">
      {pending > 0 && (
        <Link to="/mi-banda/actos?filtro=sin_responder" className="mb-alert">
          <IconBell aria-hidden />
          <span>{t('myBand.pendingAnswers', { count: pending })}</span>
          <IconArrowRight aria-hidden />
        </Link>
      )}

      {next ? (
        <section className="mb-next" aria-labelledby="mb-next-title">
          <div className="mb-next-head">
            <span id="mb-next-title" className="mb-section-label">{t('myBand.nextEvent')}</span>
            <StatusBadge event={next} />
          </div>
          <Link to={`/mi-banda/actos/${next.id}`} state={fromHere(location)} className="mb-next-body">
            <DateBlock iso={next.fecha_hora} highlight />
            <span className="mb-next-text">
              <span className="mb-next-when">
                <span className="mb-capitalize">{fmt.long(next.fecha_hora)}</span>
                {timeUnknown(next.fecha_hora) ? <strong className="mb-warn-text">{t('eventsPage.timeTbc')}</strong> : <strong>{fmt.time(next.fecha_hora)}</strong>}
              </span>
              <span className={`mb-type mb-type--${next.tipo}`}>{eventTypeLabel(next, t)}</span>
              <span className="mb-next-name">{next.nombre}</span>
              {next.lugar && <span className="mb-next-place"><IconPin aria-hidden />{next.lugar}</span>}
              {next.indicacion && <span className="mb-next-place"><strong>{t('myBand.directionSays')} {next.indicacion}</strong></span>}
              {next.convocados > 0 && (
                <span className="mb-next-going">{t('myBand.confirmedOf', { confirmed: next.confirmados, total: next.convocados })}</span>
              )}
            </span>
          </Link>
          <RsvpButtons event={next} onAnswered={onAnswered} />
          <div className="mb-next-actions">
            {next.lugar && (
              <a href={mapsUrl(next.lugar)} target="_blank" rel="noreferrer" className="mb-link-btn"><IconPin aria-hidden />{t('myBand.howToGet')}</a>
            )}
            <button type="button" className="mb-link-btn" onClick={() => downloadEventIcs({ ...next, association: currentAssociation.name })}>
              <IconCalendar aria-hidden />{t('myBand.addToCalendar')}
            </button>
          </div>
        </section>
      ) : (
        <section className="mb-card mb-empty">
          <span className="mb-card-icon" aria-hidden><IconCalendar /></span>
          <p>{t('myBand.noUpcomingDesc')}</p>
        </section>
      )}

      {upcoming.length > 0 && (
        <section>
          <div className="mb-section-head">
            <h2 className="mb-section-title">{t('myBand.comingUp')}</h2>
            <Link to="/mi-banda/actos" className="mb-more">{t('myBand.seeAll')}<IconArrowRight aria-hidden /></Link>
          </div>
          <div className="mb-list">
            {upcoming.map((event) => <EventRow key={event.id} event={event} onAnswered={onAnswered} />)}
          </div>
        </section>
      )}

      </div>

      <div className="mb-home-side">
        <Link to="/mi-banda/pagas" className="mb-card mb-card--link">
          <div className="mb-card-head">
            <span className="mb-card-icon" aria-hidden><IconCash /></span>
            <h2 className="mb-card-title">{t('myBand.myMoney', { year: money.year })}</h2>
          </div>
          <dl className="mb-figures">
            <div><dt>{t('myBand.received')}</dt><dd className="is-ok">{fmt.eur(money.recibido)}</dd></div>
            <div><dt>{t('myBand.toReceive')}</dt><dd className={money.por_recibir > 0 ? 'is-pending' : ''}>{fmt.eur(money.por_recibir)}</dd></div>
            <div><dt>{t('myBand.estimatedUnsettled')}</dt><dd>{fmt.eur(money.estimado_sin_paga)}</dd></div>
          </dl>
          <span className="mb-more">{t('myBand.seeMyPayouts')}<IconArrowRight aria-hidden /></span>
        </Link>

        <Link to="/mi-banda/actos?vista=pasados" className="mb-card mb-card--link">
          <div className="mb-card-head">
            <span className="mb-card-icon" aria-hidden><IconTrumpet /></span>
            <h2 className="mb-card-title">{t('myBand.myAttendance', { year: money.year })}</h2>
          </div>
          {attendance.con_lista > 0 ? (
            <>
              <div className="mb-attendance">
                <strong>{attendance.porcentaje} %</strong>
                <span>{t('myBand.attendanceDetail', { attended: attendance.asistidos, total: attendance.con_lista })}</span>
              </div>
              <span className="mb-meter" aria-hidden><i style={{ width: `${attendance.porcentaje}%` }} /></span>
              <ul className="mb-attendance-types">
                {attendance.por_tipo.map((row) => (
                  <li key={row.tipo}>
                    <span>{eventTypeLabel({ tipo: row.tipo }, t)}</span>
                    <strong>{row.asistidos}/{row.total}</strong>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mb-muted">{t('myBand.noAttendanceYet')}</p>
          )}
        </Link>
      </div>
      </div>
    </div>
  )
}
