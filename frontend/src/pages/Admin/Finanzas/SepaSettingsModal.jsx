import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconClose } from '../../../components/icons'

/** Datos de la asociación como acreedora SEPA (los da el banco). */
export default function SepaSettingsModal({ sepa, onClose, onSave }) {
  const { t } = useTranslation()
  const [form, setForm] = useState({ sepa_creditor_id: sepa?.creditor_id ?? '', sepa_iban: sepa?.iban ?? '', sepa_bic: sepa?.bic ?? '' })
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
      await onSave({ ...form, sepa_bic: form.sepa_bic.trim() || null })
      onClose()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <div className="fin-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="sepa-title">
      <form className="fin-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <header className="fin-modal-header">
          <h2 id="sepa-title">{t('dues.sepaTitle')}</h2>
          <button type="button" className="fin-modal-close" onClick={onClose} aria-label={t('common.close')}><IconClose /></button>
        </header>
        <div className="fin-modal-body">
          <p className="dues-help">{t('dues.sepaHelp')}</p>
          {error && <div className="fin-alert fin-alert--error">{error}</div>}
          <label className="fin-field">
            <span>{t('dues.creditorId')}</span>
            <input value={form.sepa_creditor_id} onChange={set('sepa_creditor_id')} placeholder="ES12000G12345678" required maxLength={35} autoFocus />
          </label>
          <label className="fin-field">
            <span>{t('dues.creditorIban')}</span>
            <input value={form.sepa_iban} onChange={set('sepa_iban')} placeholder="ES00 0000 0000 0000 0000 0000" required maxLength={42} />
          </label>
          <label className="fin-field">
            <span>BIC <small>({t('common.optional')})</small></span>
            <input value={form.sepa_bic} onChange={set('sepa_bic')} placeholder="CAIXESBBXXX" maxLength={11} />
          </label>
        </div>
        <footer className="fin-modal-footer">
          <button type="button" className="fb-btn fb-btn--secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="fb-btn fb-btn--primary" disabled={saving}>{saving ? t('common.saving') : t('common.save')}</button>
        </footer>
      </form>
    </div>
  )
}
