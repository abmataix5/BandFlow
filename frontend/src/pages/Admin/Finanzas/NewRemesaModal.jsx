import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconClose } from '../../../components/icons'
import { createRemesa, previewRemesa } from '../../../services/finances/duesService'
import { useFinanceFormat } from './financeFormat'

const PERIODS = ['anual', 'semestral', 'trimestral', 'mensual']

/** Nueva remesa: qué cuotas se cobran, cuándo, y vista previa de recibos. */
export default function NewRemesaModal({ token, slug, minDate, onClose, onCreated }) {
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const [periods, setPeriods] = useState(['anual'])
  const [concepto, setConcepto] = useState(() => t('dues.defaultConcept', { year: new Date().getFullYear() }))
  const [fecha, setFecha] = useState(minDate)
  const [preview, setPreview] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (periods.length === 0) return undefined
    const controller = new AbortController()
    previewRemesa(token, slug, { periodicidades: periods }, { signal: controller.signal })
      .then(setPreview)
      .catch((err) => err.name !== 'AbortError' && setError(err.message))
    return () => controller.abort()
  }, [token, slug, periods])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const toggle = (p) => setPeriods((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]))
  const shownPreview = periods.length ? preview : null

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const remesa = await createRemesa(token, slug, { concepto: concepto.trim(), fecha_cobro: fecha, periodicidades: periods })
      onCreated(remesa)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <div className="fin-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="remesa-title">
      <form className="fin-modal fin-modal--wide" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <header className="fin-modal-header">
          <h2 id="remesa-title">{t('dues.newRemesa')}</h2>
          <button type="button" className="fin-modal-close" onClick={onClose} aria-label={t('common.close')}><IconClose /></button>
        </header>
        <div className="fin-modal-body">
          {error && <div className="fin-alert fin-alert--error">{error}</div>}
          <fieldset className="dues-periods">
            <legend>{t('dues.whichDues')}</legend>
            {PERIODS.map((p) => (
              <label key={p} className={`dues-period ${periods.includes(p) ? 'is-active' : ''}`}>
                <input type="checkbox" checked={periods.includes(p)} onChange={() => toggle(p)} /> {t(`dues.periods.${p}`)}
              </label>
            ))}
          </fieldset>
          <label className="fin-field">
            <span>{t('dues.concept')}</span>
            <input value={concepto} onChange={(e) => setConcepto(e.target.value)} maxLength={140} required />
            <small className="dues-help">{t('dues.conceptHint')}</small>
          </label>
          <label className="fin-field">
            <span>{t('dues.collectionDate')}</span>
            <input type="date" value={fecha} min={minDate} onChange={(e) => setFecha(e.target.value)} required />
            <small className="dues-help">{t('dues.collectionDateHint')}</small>
          </label>

          {shownPreview && (
            <div className="dues-preview">
              <p className="dues-preview__total">
                {t('dues.previewTotal', { count: shownPreview.num, total: fmt.eur(shownPreview.total) })}
              </p>
              {shownPreview.excluidos.length > 0 && (
                <div className="dues-preview__excluded">
                  <strong>{t('dues.excludedTitle', { count: shownPreview.excluidos.length })}</strong>
                  <ul>
                    {shownPreview.excluidos.map((x) => <li key={x.socio_id}>{x.nombre} — {t(`dues.reasons.${x.motivo}`)}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
        <footer className="fin-modal-footer">
          <button type="button" className="fb-btn fb-btn--secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="fb-btn fb-btn--primary" disabled={saving || !shownPreview?.num || !concepto.trim()}>
            {saving ? t('common.saving') : t('dues.createRemesa', { count: shownPreview?.num ?? 0 })}
          </button>
        </footer>
      </form>
    </div>
  )
}
