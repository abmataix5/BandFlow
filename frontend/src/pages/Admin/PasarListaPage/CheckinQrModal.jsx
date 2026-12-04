import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import QRCode from 'qrcode'
import { IconClose, IconCopy } from '../../../components/icons'
import { useDialogFocus } from '../../../hooks'
import { fetchCheckinCode, regenerateCheckinCode } from '../../../services/attendance/attendanceService'
import { fetchEvent } from '../../../services/events/eventService'

/** Cada cuánto se refresca el contador de fichados mientras el QR está abierto. */
const POLL_MS = 5000

/**
 * QR de asistencia: se proyecta en el ensayo y cada músico lo escanea con su
 * móvil para fichar. Muestra en directo cuántos han fichado.
 */
export default function CheckinQrModal({ token, slug, event, onClose }) {
  const { t, i18n } = useTranslation()
  const [checkin, setCheckin] = useState(null)
  const [qr, setQr] = useState('')
  const [present, setPresent] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const dialogRef = useRef(null)
  useDialogFocus(dialogRef)

  const url = checkin ? `${window.location.origin}/fichar/${checkin.token}` : ''

  useEffect(() => {
    fetchCheckinCode(token, slug, event.id).then(setCheckin).catch((err) => setError(err.message))
  }, [token, slug, event.id])

  useEffect(() => {
    if (!url) return
    QRCode.toDataURL(url, { width: 640, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0c1418', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setError(t('checkin.qrError')))
  }, [url, t])

  useEffect(() => {
    let active = true
    const load = () => fetchEvent(token, slug, event.id)
      .then((ev) => active && setPresent((ev.members || []).filter((m) => m.asistio).length))
      .catch(() => {})
    load()
    const timer = setInterval(load, POLL_MS)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [token, slug, event.id])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const regenerate = async () => {
    if (!window.confirm(t('checkin.regenerateConfirm'))) return
    try {
      setCheckin(await regenerateCheckinCode(token, slug, event.id))
    } catch (err) {
      setError(err.message)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Sin portapapeles: el enlace se ve en pantalla.
    }
  }

  const fmt = (iso) => new Date(iso).toLocaleString(getLocale(i18n.language), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="qr-modal-overlay" onClick={onClose}>
      <div ref={dialogRef} className="qr-modal" role="dialog" aria-modal="true" aria-labelledby="qr-modal-title" onClick={(e) => e.stopPropagation()} tabIndex={-1}>
        <button type="button" className="qr-modal__close" onClick={onClose} aria-label={t('common.close')}><IconClose /></button>

        <p className="qr-modal__eyebrow">{t('checkin.qrEyebrow')}</p>
        <h2 id="qr-modal-title" className="qr-modal__title">{event.nombre}</h2>

        {error && <p className="qr-modal__error" role="alert">{error}</p>}

        <div className="qr-modal__code">
          {qr ? <img src={qr} alt={t('checkin.qrAlt')} /> : <span className="qr-modal__placeholder" aria-busy="true" />}
        </div>

        <p className="qr-modal__instructions">{t('checkin.qrInstructions')}</p>

        <div className="qr-modal__counter" aria-live="polite">
          <strong>{present ?? '—'}</strong>
          <span>{t('checkin.present', { count: present ?? 0 })}</span>
        </div>

        {checkin && (
          <>
            <p className="qr-modal__validity">{t('checkin.validity', { from: fmt(checkin.valido_desde), to: fmt(checkin.valido_hasta) })}</p>
            <div className="qr-modal__actions">
              <button type="button" className="fb-btn fb-btn--secondary fb-btn--sm" onClick={copy}>
                <IconCopy aria-hidden /> {copied ? t('checkin.copied') : t('checkin.copyLink')}
              </button>
              <button type="button" className="fb-btn fb-btn--ghost fb-btn--sm" onClick={regenerate}>{t('checkin.regenerate')}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function getLocale(language) {
  return { es: 'es-ES', ca: 'ca-ES', en: 'en-GB' }[language] || 'es-ES'
}
