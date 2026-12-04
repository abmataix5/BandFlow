import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconClose } from '../../../components/icons'
import { isValidIban } from './sepa'

const PERIODS = ['anual', 'semestral', 'trimestral', 'mensual']
const METHODS = ['domiciliacion', 'efectivo', 'transferencia']

/** Alta o edición de un socio con sus datos de domiciliación. */
export default function SocioModal({ socio, onClose, onSave }) {
  const { t } = useTranslation()
  const [form, setForm] = useState(() => ({
    nombre: socio?.nombre ?? '', apellidos: socio?.apellidos ?? '', dni: socio?.dni ?? '', email: socio?.email ?? '',
    telefono: socio?.telefono ?? '', direccion: socio?.direccion ?? '', iban: socio?.iban ?? '', bic: socio?.bic ?? '',
    cuota: socio ? String(socio.cuota) : '', periodicidad: socio?.periodicidad ?? 'anual', forma_pago: socio?.forma_pago ?? 'domiciliacion',
    estado: socio?.estado ?? 'activo', fecha_alta: socio?.fecha_alta ?? '', mandato_ref: socio?.mandato_ref ?? '',
    mandato_fecha: socio?.mandato_fecha ?? '', notas: socio?.notas ?? '',
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const ibanState = form.iban.trim() ? (isValidIban(form.iban) ? 'ok' : 'bad') : null
  const direct = form.forma_pago === 'domiciliacion'

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    const payload = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]))
    payload.cuota = Number(form.cuota) || 0
    try {
      await onSave(payload)
      onClose()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <div className="fin-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="socio-title">
      <form className="fin-modal fin-modal--wide" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <header className="fin-modal-header">
          <h2 id="socio-title">{socio ? t('dues.editSocio', { n: socio.numero_socio }) : t('dues.newSocio')}</h2>
          <button type="button" className="fin-modal-close" onClick={onClose} aria-label={t('common.close')}><IconClose /></button>
        </header>
        <div className="fin-modal-body">
          {error && <div className="fin-alert fin-alert--error">{error}</div>}
          <div className="fin-field-row">
            <label className="fin-field"><span>{t('dues.firstName')}</span><input value={form.nombre} onChange={set('nombre')} required maxLength={255} autoFocus /></label>
            <label className="fin-field"><span>{t('dues.lastName')}</span><input value={form.apellidos} onChange={set('apellidos')} maxLength={255} /></label>
          </div>
          <div className="fin-field-row">
            <label className="fin-field"><span>DNI / NIE</span><input value={form.dni} onChange={set('dni')} maxLength={20} /></label>
            <label className="fin-field"><span>{t('dues.phone')}</span><input type="tel" value={form.telefono} onChange={set('telefono')} maxLength={40} /></label>
          </div>
          <div className="fin-field-row">
            <label className="fin-field"><span>Email</span><input type="email" value={form.email} onChange={set('email')} maxLength={255} /></label>
            <label className="fin-field"><span>{t('dues.address')}</span><input value={form.direccion} onChange={set('direccion')} maxLength={255} /></label>
          </div>

          <h3 className="dues-subtitle">{t('dues.fee')}</h3>
          <div className="fin-field-row dues-row-3">
            <label className="fin-field"><span>{t('dues.amount')} (€)</span><input type="number" min="0" step="0.01" value={form.cuota} onChange={set('cuota')} required inputMode="decimal" /></label>
            <label className="fin-field">
              <span>{t('dues.period')}</span>
              <select value={form.periodicidad} onChange={set('periodicidad')}>{PERIODS.map((p) => <option key={p} value={p}>{t(`dues.periods.${p}`)}</option>)}</select>
            </label>
            <label className="fin-field">
              <span>{t('dues.paymentMethod')}</span>
              <select value={form.forma_pago} onChange={set('forma_pago')}>{METHODS.map((m) => <option key={m} value={m}>{t(`dues.methods.${m}`)}</option>)}</select>
            </label>
          </div>

          {direct && (
            <>
              <h3 className="dues-subtitle">{t('dues.mandate')}</h3>
              <div className="fin-field-row">
                <label className={`fin-field dues-iban dues-iban--${ibanState ?? 'empty'}`}>
                  <span>IBAN {ibanState === 'ok' && '✓'}</span>
                  <input value={form.iban} onChange={set('iban')} placeholder="ES00 0000 0000 0000 0000 0000" maxLength={42} autoComplete="off" aria-invalid={ibanState === 'bad'} />
                  {ibanState === 'bad' && <small>{t('dues.ibanInvalid')}</small>}
                </label>
                <label className="fin-field"><span>BIC <small>({t('common.optional')})</small></span><input value={form.bic} onChange={set('bic')} maxLength={11} /></label>
              </div>
              <div className="fin-field-row">
                <label className="fin-field"><span>{t('dues.mandateRef')} <small>({t('dues.auto')})</small></span><input value={form.mandato_ref} onChange={set('mandato_ref')} maxLength={35} /></label>
                <label className="fin-field"><span>{t('dues.mandateDate')}</span><input type="date" value={form.mandato_fecha} onChange={set('mandato_fecha')} /></label>
              </div>
            </>
          )}

          <div className="fin-field-row">
            <label className="fin-field"><span>{t('dues.joinDate')}</span><input type="date" value={form.fecha_alta} onChange={set('fecha_alta')} /></label>
            <label className="fin-field">
              <span>{t('dues.status')}</span>
              <select value={form.estado} onChange={set('estado')}>
                <option value="activo">{t('dues.statuses.activo')}</option>
                <option value="baja">{t('dues.statuses.baja')}</option>
              </select>
            </label>
          </div>
          <label className="fin-field"><span>{t('finances.notes')} <small>({t('common.optional')})</small></span><textarea value={form.notas} onChange={set('notas')} rows={2} maxLength={5000} /></label>
        </div>
        <footer className="fin-modal-footer">
          <button type="button" className="fb-btn fb-btn--secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="fb-btn fb-btn--primary" disabled={saving || !form.nombre.trim() || form.cuota === '' || ibanState === 'bad'}>{saving ? t('common.saving') : t('common.save')}</button>
        </footer>
      </form>
    </div>
  )
}
