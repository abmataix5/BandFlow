import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { HiX, HiCurrencyEuro, HiCash, HiCheckCircle, HiXCircle, HiPencil } from 'react-icons/hi'
import { updateEvent } from '../../services/events/eventService'
import { fetchMembers } from '../../services/associations/associationService'
import './EventPaymentModal.scss'

const FORMAS_PAGO = ['transferencia', 'efectivo', 'personalizado']

function getMemberName(m) {
  if (m.first_name && m.last_name) return `${m.first_name} ${m.last_name}`.trim()
  return m.name || '—'
}

export default function EventPaymentModal({ event, association, onClose, onSuccess, token }) {
  const { t } = useTranslation()

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [members, setMembers] = useState([])
  const [importeCobrado, setImporteCobrado] = useState('')
  const [costeTransporte, setCosteTransporte] = useState('')
  const [porcentajeBanda, setPorcentajeBanda] = useState('')
  const [formaPago, setFormaPago] = useState('')
  const [formaPagoPersonalizado, setFormaPagoPersonalizado] = useState('')
  const [pagado, setPagado] = useState(false)
  const [cobradoPorId, setCobradoPorId] = useState('')
  const [notaCobro, setNotaCobro] = useState('')

  useEffect(() => {
    if (event) {
      setImporteCobrado(event.importe_cobrado != null ? String(event.importe_cobrado) : '')
      setCosteTransporte(event.coste_transporte != null ? String(event.coste_transporte) : '')
      setPorcentajeBanda(event.porcentaje_banda != null ? String(event.porcentaje_banda) : '')
      setFormaPago(event.forma_pago || '')
      setFormaPagoPersonalizado(event.forma_pago_personalizado || '')
      setPagado(Boolean(event.pagado))
      setCobradoPorId(event.cobrado_por_id ? String(event.cobrado_por_id) : '')
      setNotaCobro(event.nota_cobro || '')
    }
  }, [event])

  useEffect(() => {
    if (token && association?.slug) {
      fetchMembers(token, association.slug, { per_page: 'all' })
        .then(({ members: list }) => setMembers(list || []))
        .catch(() => setMembers([]))
    }
  }, [token, association?.slug])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!token || !association?.slug || !event) return
    setError('')
    setLoading(true)
    try {
      const payload = {
        importe_cobrado: importeCobrado ? parseFloat(importeCobrado) : null,
        coste_transporte: hasTransport && costeTransporte ? parseFloat(costeTransporte) : null,
        porcentaje_banda: porcentajeBanda ? parseFloat(porcentajeBanda) : null,
        forma_pago: formaPago || null,
        forma_pago_personalizado: formaPago === 'personalizado' ? formaPagoPersonalizado.trim() || null : null,
        pagado,
        cobrado_por_id: cobradoPorId ? parseInt(cobradoPorId, 10) : null,
        nota_cobro: notaCobro.trim() || null,
      }
      await updateEvent(token, association.slug, event.id, payload)
      onSuccess?.()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (!event) return null

  const hasTransport = ['bus', 'coche'].includes(event.transporte)
  const importe = importeCobrado ? parseFloat(importeCobrado) : 0
  const costeTrans = hasTransport && costeTransporte ? parseFloat(costeTransporte) : 0
  const pct = porcentajeBanda ? parseFloat(porcentajeBanda) : 0
  const baseReparto = Math.max(0, importe - costeTrans)
  const banda = baseReparto * (pct / 100)
  const musicos = baseReparto - banda
  const assignedCount = event.members?.length ?? 0
  const porMusico = assignedCount > 0 ? musicos / assignedCount : 0

  const showSummary = importe > 0

  return (
    <div className="event-payment-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="event-payment-modal" onClick={(e) => e.stopPropagation()}>
        <div className="event-payment-modal-header">
          <div className="event-payment-modal-header-title">
            <div className="event-payment-modal-header-icon" aria-hidden>
              <HiCurrencyEuro />
            </div>
            <h2>{t('eventsPage.paymentTitle')}: {event.nombre}</h2>
          </div>
          <button type="button" className="event-payment-modal-close" onClick={onClose} aria-label={t('common.close')}>
            <HiX />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="event-payment-modal-form">
          {error && <div className="event-payment-modal-error">{error}</div>}

          <div className="event-payment-modal-field">
            <label htmlFor="payment-importe">{t('eventsPage.paymentAmount')}</label>
            <div className="event-payment-modal-input-wrap">
              <HiCurrencyEuro className="event-payment-modal-field-icon" aria-hidden />
              <input
                id="payment-importe"
                type="number"
                step="0.01"
                min="0"
                value={importeCobrado}
                onChange={(e) => setImporteCobrado(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </div>

          {hasTransport ? (
            <div className="event-payment-modal-field">
              <label htmlFor="payment-transporte">{t('eventsPage.paymentTransportCost')}</label>
              <div className="event-payment-modal-input-wrap">
                <HiCurrencyEuro className="event-payment-modal-field-icon" aria-hidden />
                <input
                  id="payment-transporte"
                  type="number"
                  step="0.01"
                  min="0"
                  value={costeTransporte}
                  onChange={(e) => setCosteTransporte(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <span className="event-payment-modal-hint">{t('eventsPage.paymentTransportCostHint')}</span>
            </div>
          ) : (
            <div className="event-payment-modal-field event-payment-modal-field--no-transport">
              <span className="event-payment-modal-no-transport">{t('eventsPage.paymentNoTransport')}</span>
            </div>
          )}

          <div className="event-payment-modal-field">
            <label htmlFor="payment-porcentaje">{t('eventsPage.paymentBandPercentage')}</label>
            <div className="event-payment-modal-input-wrap">
              <input
                id="payment-porcentaje"
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={porcentajeBanda}
                onChange={(e) => setPorcentajeBanda(e.target.value)}
                placeholder="0"
              />
              <span className="event-payment-modal-suffix">%</span>
            </div>
          </div>

          {showSummary && (
            <div className="event-payment-modal-summary">
              <h4 className="event-payment-modal-summary-title">{t('eventsPage.paymentSummaryTitle')}</h4>
              <div className="event-payment-modal-summary-rows">
                <div className="event-payment-modal-summary-row">
                  <span>{t('eventsPage.paymentSummaryTotal')}</span>
                  <span>{importe.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €</span>
                </div>
                {hasTransport && costeTrans > 0 && (
                  <div className="event-payment-modal-summary-row event-payment-modal-summary-row--deduct">
                    <span>{t('eventsPage.paymentSummaryTransport')}</span>
                    <span>− {costeTrans.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €</span>
                  </div>
                )}
                <div className="event-payment-modal-summary-row event-payment-modal-summary-row--base">
                  <span>{t('eventsPage.paymentSummaryBase')}</span>
                  <span>{baseReparto.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €</span>
                </div>
                <div className="event-payment-modal-summary-row event-payment-modal-summary-row--band">
                  <span>{t('eventsPage.paymentSummaryBand', { pct })}</span>
                  <span>{banda.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €</span>
                </div>
                <div className="event-payment-modal-summary-row event-payment-modal-summary-row--musicians">
                  <span>{t('eventsPage.paymentSummaryMusicians')}</span>
                  <span>{musicos.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €</span>
                </div>
                {assignedCount > 0 && (
                  <div className="event-payment-modal-summary-row event-payment-modal-summary-row--per">
                    <span>{t('eventsPage.paymentSummaryPerMusician', { count: assignedCount })}</span>
                    <span>≈ {porMusico.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €</span>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="event-payment-modal-field">
            <label htmlFor="payment-forma">{t('eventsPage.paymentMethod')}</label>
            <div className="event-payment-modal-input-wrap">
              <HiCash className="event-payment-modal-field-icon" aria-hidden />
              <select id="payment-forma" value={formaPago} onChange={(e) => setFormaPago(e.target.value)}>
                <option value="">—</option>
                {FORMAS_PAGO.map((k) => (
                  <option key={k} value={k}>{t(`eventsPage.paymentMethod${k.charAt(0).toUpperCase() + k.slice(1)}`)}</option>
                ))}
              </select>
            </div>
          </div>

          {formaPago === 'personalizado' && (
            <div className="event-payment-modal-field">
              <label htmlFor="payment-forma-custom">{t('eventsPage.paymentMethodCustomPlaceholder')}</label>
              <input
                id="payment-forma-custom"
                type="text"
                value={formaPagoPersonalizado}
                onChange={(e) => setFormaPagoPersonalizado(e.target.value)}
                placeholder={t('eventsPage.paymentMethodCustomPlaceholder')}
                className="event-payment-modal-input"
              />
            </div>
          )}

          <div className="event-payment-modal-field event-payment-modal-field--notes">
            <label htmlFor="payment-nota">{t('eventsPage.paymentNote')}</label>
            <div className="event-payment-modal-textarea-wrap">
              <HiPencil className="event-payment-modal-field-icon" aria-hidden />
              <textarea
                id="payment-nota"
                value={notaCobro}
                onChange={(e) => setNotaCobro(e.target.value)}
                placeholder={t('eventsPage.paymentNotePlaceholder')}
                className="event-payment-modal-textarea"
                rows={4}
              />
            </div>
          </div>

          <div className="event-payment-modal-field event-payment-modal-field--status">
            <span className="event-payment-modal-status-label">{t('eventsPage.paymentStatusLabel')}</span>
            <div className="event-payment-modal-status-toggle" role="group" aria-label={t('eventsPage.paymentStatusLabel')}>
              <button
                type="button"
                className={`event-payment-modal-status-btn event-payment-modal-status-btn--paid ${pagado ? 'is-active' : ''}`}
                onClick={() => setPagado(true)}
                aria-pressed={pagado}
              >
                <HiCheckCircle aria-hidden />
                <span>{t('eventsPage.paymentPaid')}</span>
              </button>
              <button
                type="button"
                className={`event-payment-modal-status-btn event-payment-modal-status-btn--pending ${!pagado ? 'is-active' : ''}`}
                onClick={() => setPagado(false)}
                aria-pressed={!pagado}
              >
                <HiXCircle aria-hidden />
                <span>{t('eventsPage.paymentPending')}</span>
              </button>
            </div>
          </div>

          <div className="event-payment-modal-field">
            <label htmlFor="payment-cobrado">{t('eventsPage.paymentCollectedBy')}</label>
            <select
              id="payment-cobrado"
              value={cobradoPorId}
              onChange={(e) => setCobradoPorId(e.target.value)}
              className="event-payment-modal-select"
            >
              <option value="">—</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{getMemberName(m)}</option>
              ))}
            </select>
          </div>

          <div className="event-payment-modal-actions">
            <button type="button" className="event-payment-modal-btn event-payment-modal-btn--secondary" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="event-payment-modal-btn event-payment-modal-btn--primary" disabled={loading}>
              {loading ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
