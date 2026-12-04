import { useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatDistanceToNowStrict, isPast, parseISO } from 'date-fns'
import {
  IconBell,
  IconBus,
  IconCar,
  IconCheck,
  IconCheckCircle,
  IconChevronRight,
  IconClock,
  IconClose,
  IconPin,
  IconShirt,
} from '../../components/icons'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import { fromHere } from '../../hooks/useBackNavigation'
import { useDialogFocus } from '../../hooks/useDialogFocus'
import { respondToEvent } from '../../services/myband/myBandService'
import { getDateFnsLocale } from '../../utils/date'
import { eventTypeLabel, transportLabel, uniformLabel } from '../../utils/eventLabels'
import { timeUnknown, useMbFormat } from './format'

/** Día y mes grandes, como en una agenda. */
export function DateBlock({ iso, muted = false, highlight = false }) {
  const { t, i18n } = useTranslation()
  const fmt = useMbFormat(i18n, t)
  return (
    <span className={`mb-date ${muted ? 'is-muted' : ''} ${highlight ? 'is-highlight' : ''}`} aria-hidden>
      <span className="mb-date-weekday">{fmt.weekdayShort(iso)}</span>
      <span className="mb-date-day">{fmt.day(iso)}</span>
      <span className="mb-date-month">{fmt.monthShort(iso)}</span>
    </span>
  )
}

/** Mi respuesta a la convocatoria o, si ya pasó, si asistí. */
export function StatusBadge({ event }) {
  const { t } = useTranslation()

  if (event.pasado) {
    if (event.asisti === true) return <span className="mb-badge mb-badge--ok"><IconCheck aria-hidden />{t('myBand.attended')}</span>
    if (event.asisti === false) return <span className="mb-badge mb-badge--no"><IconClose aria-hidden />{t('myBand.missed')}</span>
    return <span className="mb-badge">{t('myBand.noRollCall')}</span>
  }

  if (event.mi_estado === 'confirmado') {
    return (
      <span className="mb-badge mb-badge--ok">
        <IconCheck aria-hidden />
        {event.auto_confirmado ? t('myBand.confirmedAuto') : t('myBand.confirmed')}
      </span>
    )
  }
  if (event.mi_estado === 'rechazado') {
    return <span className="mb-badge mb-badge--no"><IconClose aria-hidden />{t('myBand.notGoing')}</span>
  }
  return <span className="mb-badge mb-badge--pending"><IconClock aria-hidden />{t('myBand.toAnswer')}</span>
}

/** Explica en qué punto está la respuesta: confirmada, aviso enviado o plazo. */
export function ResponseInfo({ event }) {
  const { t, i18n } = useTranslation()
  const fmt = useMbFormat(i18n, t)
  const locale = getDateFnsLocale(i18n.language)

  if (event.pasado) return null

  if (event.mi_estado === 'confirmado') {
    return (
      <p className="mb-response-info is-ok">
        <IconCheckCircle aria-hidden />
        <span>
          {event.auto_confirmado
            ? t('myBand.autoConfirmedInfo')
            : event.respondido_at
              ? t('myBand.confirmedInfo', { when: formatDistanceToNowStrict(parseISO(event.respondido_at), { addSuffix: true, locale }) })
              : t('myBand.confirmedByDirection')}
        </span>
      </p>
    )
  }

  if (event.mi_estado === 'rechazado') {
    return (
      <p className="mb-response-info is-no">
        <IconBell aria-hidden />
        <span>
          {t('myBand.declinedInfo')}
          {event.mi_motivo && <em className="mb-response-reason">«{event.mi_motivo}»</em>}
        </span>
      </p>
    )
  }

  const deadline = event.autoconfirma_at ? parseISO(event.autoconfirma_at) : null
  return (
    <p className="mb-response-info is-pending">
      <IconClock aria-hidden />
      <span>
        {deadline && !isPast(deadline)
          ? t('myBand.answerBefore', { date: `${fmt.weekday(event.autoconfirma_at)} ${fmt.date(event.autoconfirma_at)}, ${fmt.time(event.autoconfirma_at)}` })
          : t('myBand.answerSoon')}
      </span>
    </p>
  )
}

/** Diálogo para «No puedo ir»: motivo opcional y aviso a la dirección. */
function DeclineDialog({ event, onCancel, onConfirm, busy }) {
  const { t } = useTranslation()
  const ref = useRef(null)
  const [reason, setReason] = useState(event.mi_motivo ?? '')
  useDialogFocus(ref)

  return (
    <div className="mb-dialog-overlay" onClick={onCancel}>
      <div
        ref={ref}
        className="mb-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`mb-decline-${event.id}`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      >
        <h2 id={`mb-decline-${event.id}`} className="mb-dialog-title">{t('myBand.declineTitle')}</h2>
        <p className="mb-dialog-text">{t('myBand.declineText', { name: event.nombre })}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onConfirm(reason)
          }}
        >
          <label className="mb-field">
            <span>{t('myBand.declineReason')} <span className="mb-muted">({t('common.optional')})</span></span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder={t('myBand.declineReasonPlaceholder')}
              data-autofocus
            />
          </label>
          <div className="mb-dialog-actions">
            <button type="button" className="fb-btn fb-btn--secondary" onClick={onCancel}>{t('common.cancel')}</button>
            <button type="submit" className="fb-btn mb-btn-danger" disabled={busy}>
              {busy ? t('common.saving') : t('myBand.declineSend')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/** Botones «Voy» / «No puedo ir». Devuelve el acto actualizado con `onAnswered`. */
export function RsvpButtons({ event, onAnswered, size = 'md', showInfo = true }) {
  const { t } = useTranslation()
  const { token } = useAuth()
  const { currentAssociation } = useAssociation()
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const [declining, setDeclining] = useState(false)

  if (event.pasado) return null

  const send = async (estado, motivo = null) => {
    setBusy(estado)
    setError('')
    try {
      const updated = await respondToEvent(token, currentAssociation.slug, event.id, { estado, motivo })
      onAnswered?.(updated)
      setDeclining(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  const going = event.mi_estado === 'confirmado'
  const notGoing = event.mi_estado === 'rechazado'

  return (
    <div className={`mb-rsvp mb-rsvp--${size}`}>
      <div className="mb-rsvp-buttons" role="group" aria-label={t('myBand.yourAnswer')}>
        <button
          type="button"
          className={`mb-rsvp-btn is-yes ${going ? 'is-active' : ''}`}
          aria-pressed={going}
          disabled={busy !== null}
          onClick={() => !going && send('confirmado')}
        >
          <IconCheck aria-hidden />
          {busy === 'confirmado' ? t('common.saving') : going ? t('myBand.confirmed') : t('myBand.imGoing')}
        </button>
        <button
          type="button"
          className={`mb-rsvp-btn is-no ${notGoing ? 'is-active' : ''}`}
          aria-pressed={notGoing}
          disabled={busy !== null}
          onClick={() => setDeclining(true)}
        >
          <IconClose aria-hidden />
          {notGoing ? t('myBand.notGoing') : t('myBand.cantGo')}
        </button>
      </div>
      {showInfo && <ResponseInfo event={event} />}
      {error && <p className="mb-error" role="alert">{error}</p>}
      {declining && (
        <DeclineDialog
          event={event}
          busy={busy === 'rechazado'}
          onCancel={() => setDeclining(false)}
          onConfirm={(reason) => send('rechazado', reason)}
        />
      )}
    </div>
  )
}

/** Tarjeta de acto para las listas. */
export function EventRow({ event, onAnswered, showRsvp = true }) {
  const { t, i18n } = useTranslation()
  const fmt = useMbFormat(i18n, t)
  const location = useLocation()
  const transport = transportLabel(event.transporte, t)
  const uniform = uniformLabel(event.uniforme, t)
  const pending = !event.pasado && event.mi_estado === 'pendiente'

  return (
    <article className={`mb-event ${event.pasado ? 'is-past' : ''} ${pending ? 'is-pending' : ''} ${!event.pasado && event.mi_estado === 'rechazado' ? 'is-declined' : ''}`}>
      <Link to={`/mi-banda/actos/${event.id}`} state={fromHere(location)} className="mb-event-link">
        <DateBlock iso={event.fecha_hora} muted={event.pasado} />
        <span className="mb-event-main">
          <span className="mb-event-top">
            <span className={`mb-type mb-type--${event.tipo}`}>{eventTypeLabel(event, t)}</span>
            <StatusBadge event={event} />
            {event.conductor && <span className="mb-badge mb-badge--info"><IconCar aria-hidden />{t('myBand.youDrive')}</span>}
          </span>
          <strong className="mb-event-name">{event.nombre}</strong>
          <span className="mb-event-meta">
            <span className="mb-capitalize">{fmt.when(event.fecha_hora)}</span>
            {' · '}
            {timeUnknown(event.fecha_hora) ? <span className="mb-warn-text">{t('eventsPage.timeTbc')}</span> : fmt.time(event.fecha_hora)}
            {event.lugar && <> · <IconPin aria-hidden /> {event.lugar}</>}
          </span>
          {!event.pasado && (transport || uniform || event.convocados || event.indicacion) && (
            <span className="mb-event-chips">
              {event.indicacion && <span className="is-strong">{event.indicacion}</span>}
              {uniform && <span><IconShirt aria-hidden />{event.uniforme === 'personalizado' && event.uniforme_texto ? event.uniforme_texto : uniform}</span>}
              {transport && event.transporte !== 'sin' && <span>{event.transporte === 'coche' ? <IconCar aria-hidden /> : <IconBus aria-hidden />}{transport}</span>}
              {event.convocados > 0 && <span>{t('myBand.confirmedOf', { confirmed: event.confirmados, total: event.convocados })}</span>}
            </span>
          )}
        </span>
        <IconChevronRight className="mb-event-chevron" aria-hidden />
      </Link>
      {showRsvp && !event.pasado && <RsvpButtons event={event} onAnswered={onAnswered} size="sm" />}
    </article>
  )
}
