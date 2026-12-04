import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconClose } from '../../../components/icons'
import { CLIENT_TYPES } from './constants'


/** Alta o edición de un cliente de actuaciones. */
export default function ClientModal({ client, onClose, onSave }) {
  const { t } = useTranslation()
  const [form, setForm] = useState(() => ({
    nombre: client?.nombre ?? '', tipo: client?.tipo ?? 'comision_fiestas', nif: client?.nif ?? '', contacto: client?.contacto ?? '',
    email: client?.email ?? '', telefono: client?.telefono ?? '', direccion: client?.direccion ?? '', notas: client?.notas ?? '',
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]))
      payload.tipo = form.tipo
      await onSave(payload)
      onClose()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <div className="fin-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="client-title">
      <form className="fin-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <header className="fin-modal-header">
          <h2 id="client-title">{client ? t('contracting.editClient') : t('contracting.newClient')}</h2>
          <button type="button" className="fin-modal-close" onClick={onClose} aria-label={t('common.close')}><IconClose /></button>
        </header>
        <div className="fin-modal-body">
          {error && <div className="fin-alert fin-alert--error">{error}</div>}
          <label className="fin-field">
            <span>{t('contracting.clientName')}</span>
            <input value={form.nombre} onChange={set('nombre')} required maxLength={255} autoFocus placeholder={t('contracting.clientNamePlaceholder')} />
          </label>
          <div className="fin-field-row">
            <label className="fin-field">
              <span>{t('contracting.clientType')}</span>
              <select value={form.tipo} onChange={set('tipo')}>
                {CLIENT_TYPES.map((tp) => <option key={tp} value={tp}>{t(`contracting.clientTypes.${tp}`)}</option>)}
              </select>
            </label>
            <label className="fin-field">
              <span>NIF / CIF <small>({t('common.optional')})</small></span>
              <input value={form.nif} onChange={set('nif')} maxLength={20} />
            </label>
          </div>
          <label className="fin-field">
            <span>{t('contracting.contactPerson')} <small>({t('common.optional')})</small></span>
            <input value={form.contacto} onChange={set('contacto')} maxLength={255} />
          </label>
          <div className="fin-field-row">
            <label className="fin-field">
              <span>{t('contracting.phone')}</span>
              <input type="tel" value={form.telefono} onChange={set('telefono')} maxLength={40} />
            </label>
            <label className="fin-field">
              <span>Email</span>
              <input type="email" value={form.email} onChange={set('email')} maxLength={255} />
            </label>
          </div>
          <label className="fin-field">
            <span>{t('contracting.address')} <small>({t('common.optional')})</small></span>
            <input value={form.direccion} onChange={set('direccion')} maxLength={255} />
          </label>
          <label className="fin-field">
            <span>{t('contracting.notes')} <small>({t('common.optional')})</small></span>
            <textarea value={form.notas} onChange={set('notas')} rows={2} maxLength={5000} />
          </label>
        </div>
        <footer className="fin-modal-footer">
          <button type="button" className="fb-btn fb-btn--secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="fb-btn fb-btn--primary" disabled={saving || !form.nombre.trim()}>{saving ? t('common.saving') : t('common.save')}</button>
        </footer>
      </form>
    </div>
  )
}
