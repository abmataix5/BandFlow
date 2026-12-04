import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconCheckCircle, IconXCircle, IconCalendar, IconPin } from '../../components/icons'
import Logo from '../../components/Logo'
import { useAuth } from '../../contexts/AuthContext'
import { checkIn } from '../../services/attendance/attendanceService'
import { clearAfterLogin, setAfterLogin } from '../../utils/afterLogin'
import { getIntlLocale } from '../../utils/date'
import './CheckinPage.scss'

/**
 * Página a la que lleva el QR de asistencia: ficha al músico en el acto.
 * Sin sesión, manda a iniciarla y vuelve aquí después.
 */
export default function CheckinPage() {
  const { code } = useParams()
  const { t, i18n } = useTranslation()
  const { user, token } = useAuth()
  const [state, setState] = useState({ status: 'loading' })

  useEffect(() => {
    if (!user || !token) return undefined
    clearAfterLogin()
    let active = true
    checkIn(token, code)
      .then((data) => active && setState({ status: 'ok', data }))
      .catch((error) => active && setState({ status: 'error', message: error.message }))
    return () => {
      active = false
    }
  }, [user, token, code])

  if (!user) {
    setAfterLogin(`/fichar/${encodeURIComponent(code)}`)
    return <Navigate to="/auth" replace />
  }

  const event = state.data?.evento
  const when = event
    ? new Date(event.fecha_hora).toLocaleString(getIntlLocale(i18n.language), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    : null

  return (
    <main className="checkin-page">
      <div className="checkin-card" aria-live="polite">
        <Logo />

        {state.status === 'loading' && (
          <div className="checkin-state">
            <span className="checkin-spinner" aria-hidden />
            <p>{t('checkin.loading')}</p>
          </div>
        )}

        {state.status === 'ok' && (
          <div className="checkin-state checkin-state--ok">
            <IconCheckCircle className="checkin-icon" aria-hidden />
            <h1>{state.data.ya_fichado ? t('checkin.alreadyTitle') : t('checkin.okTitle')}</h1>
            <p className="checkin-band">{event.asociacion}</p>
            <div className="checkin-event">
              <strong>{event.nombre}</strong>
              <span><IconCalendar aria-hidden /> {when}</span>
              {event.lugar && <span><IconPin aria-hidden /> {event.lugar}</span>}
            </div>
            {!state.data.convocado && <p className="checkin-note">{t('checkin.notConvened')}</p>}
          </div>
        )}

        {state.status === 'error' && (
          <div className="checkin-state checkin-state--error">
            <IconXCircle className="checkin-icon" aria-hidden />
            <h1>{t('checkin.errorTitle')}</h1>
            <p>{state.message}</p>
          </div>
        )}

        <Link to="/" className="fb-btn fb-btn--secondary checkin-home">{t('checkin.goHome')}</Link>
      </div>
    </main>
  )
}
