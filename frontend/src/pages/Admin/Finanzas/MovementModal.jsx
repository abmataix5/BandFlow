import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { format } from 'date-fns'
import { IconClose } from '../../../components/icons'
import { CATEGORIES, METHODS } from './financeFormat'

/** Alta o edición de un ingreso/gasto. */
export default function MovementModal({ movement, initialType = 'gasto', onClose, onSave }) {
  const { t } = useTranslation()
  const [tipo, setTipo] = useState(movement?.tipo ?? initialType)
  const [concepto, setConcepto] = useState(movement?.concepto ?? '')
  const [importe, setImporte] = useState(movement ? String(movement.importe) : '')
  const [fecha, setFecha] = useState(movement?.fecha ?? format(new Date(), 'yyyy-MM-dd'))
  const [categoria, setCategoria] = useState(movement?.categoria ?? '')
  const [metodo, setMetodo] = useState(movement?.metodo ?? '')
  const [notas, setNotas] = useState(movement?.notas ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const changeType = (next) => {
    setTipo(next)
    if (!CATEGORIES[next].includes(categoria)) setCategoria('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave({
        tipo,
        concepto: concepto.trim(),
        importe: parseFloat(importe),
        fecha,
        categoria,
        metodo: metodo || null,
        notas: notas.trim() || null,
      })
      onClose()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <div className="fin-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="movement-title">
      <form className="fin-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <header className="fin-modal-header">
          <h2 id="movement-title">{movement ? t('finances.editMovement') : tipo === 'ingreso' ? t('finances.addIncome') : t('finances.addExpense')}</h2>
          <button type="button" className="fin-modal-close" onClick={onClose} aria-label={t('common.close')}><IconClose /></button>
        </header>

        <div className="fin-modal-body">
          {error && <div className="fin-alert fin-alert--error">{error}</div>}

          <div className="fin-type-toggle" role="group" aria-label={t('finances.movementType')}>
            <button type="button" className={`is-income ${tipo === 'ingreso' ? 'is-active' : ''}`} aria-pressed={tipo === 'ingreso'} onClick={() => changeType('ingreso')}>
              + {t('finances.income')}
            </button>
            <button type="button" className={`is-expense ${tipo === 'gasto' ? 'is-active' : ''}`} aria-pressed={tipo === 'gasto'} onClick={() => changeType('gasto')}>
              − {t('finances.expense')}
            </button>
          </div>

          <label className="fin-field">
            <span>{t('finances.concept')}</span>
            <input value={concepto} onChange={(e) => setConcepto(e.target.value)} maxLength={160} required autoFocus
              placeholder={tipo === 'ingreso' ? t('finances.conceptIncomePlaceholder') : t('finances.conceptExpensePlaceholder')} />
          </label>

          <div className="fin-field-row">
            <label className="fin-field">
              <span>{t('finances.amount')} (€)</span>
              <input type="number" min="0.01" step="0.01" value={importe} onChange={(e) => setImporte(e.target.value)} required inputMode="decimal" />
            </label>
            <label className="fin-field">
              <span>{t('finances.date')}</span>
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
            </label>
          </div>

          <div className="fin-field-row">
            <label className="fin-field">
              <span>{t('finances.category')}</span>
              <select value={categoria} onChange={(e) => setCategoria(e.target.value)} required>
                <option value="" disabled>{t('finances.chooseCategory')}</option>
                {CATEGORIES[tipo].map((c) => <option key={c} value={c}>{t(`finances.categories.${c}`)}</option>)}
              </select>
            </label>
            <label className="fin-field">
              <span>{t('finances.method')} <small>({t('common.optional')})</small></span>
              <select value={metodo} onChange={(e) => setMetodo(e.target.value)}>
                <option value="">—</option>
                {METHODS.map((m) => <option key={m} value={m}>{t(`finances.methods.${m}`)}</option>)}
              </select>
            </label>
          </div>

          <label className="fin-field">
            <span>{t('finances.notes')} <small>({t('common.optional')})</small></span>
            <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={2} maxLength={2000} />
          </label>
        </div>

        <footer className="fin-modal-footer">
          <button type="button" className="fb-btn fb-btn--secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="fb-btn fb-btn--primary" disabled={saving || !concepto.trim() || !importe || !categoria}>
            {saving ? t('common.saving') : t('common.save')}
          </button>
        </footer>
      </form>
    </div>
  )
}
