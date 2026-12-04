import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconEdit, IconPlus, IconTrash } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useFlashMessage } from '../../../hooks/useFlashMessage'
import { useQuery } from '../../../hooks/useQuery'
import { useScrollRestoration } from '../../../hooks/useScrollRestoration'
import { useUrlState } from '../../../hooks/useUrlState'
import {
  createMovement,
  deleteMovement,
  fetchMovements,
  updateMovement,
} from '../../../services/finances/financeService'
import FinanzasTabs from './FinanzasTabs'
import MovementModal from './MovementModal'
import YearSelect, { CURRENT_YEAR } from './YearSelect'
import { CATEGORIES, useFinanceFormat } from './financeFormat'
import './Finanzas.scss'

// `nuevo` abre la ventana de alta al llegar (p. ej. desde el Resumen).
const URL_DEFAULTS = { anio: CURRENT_YEAR, tipo: '', categoria: '', nuevo: '' }

/** Tesorería · Ingresos y gastos generales. */
export default function MovimientosPage() {
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const [url, updateUrl] = useUrlState(URL_DEFAULTS)
  const year = url.anio === 'todos' ? null : url.anio
  const [editing, setEditing] = useState(null)
  const [successMsg, flash] = useFlashMessage()
  const [error, setError] = useState('')

  const query = useQuery(
    slug && token ? JSON.stringify(['movements', slug, year, url.tipo, url.categoria]) : null,
    (signal) => fetchMovements(token, slug, { year, tipo: url.tipo, categoria: url.categoria }, { signal }),
    null,
  )
  useScrollRestoration(!query.loading && query.data !== null)
  const data = query.data

  const creatingType = ['ingreso', 'gasto'].includes(url.nuevo) ? url.nuevo : null
  const modalOpen = editing || creatingType
  const closeModal = () => {
    setEditing(null)
    if (creatingType) updateUrl({ nuevo: '' })
  }

  const handleSave = async (payload) => {
    if (editing) await updateMovement(token, slug, editing.id, payload)
    else await createMovement(token, slug, payload)
    flash(editing ? t('finances.movementUpdated') : t('finances.movementCreated'))
    query.reload()
  }

  const handleDelete = async (movement) => {
    if (!window.confirm(t('finances.deleteMovementConfirm', { name: movement.concepto }))) return
    setError('')
    try {
      await deleteMovement(token, slug, movement.id)
      flash(t('finances.movementDeleted'))
      query.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  const categories = url.tipo ? CATEGORIES[url.tipo] : [...new Set([...CATEGORIES.ingreso, ...CATEGORIES.gasto])]

  return (
    <div className="fin-page">
      <FinanzasTabs />

      <div className="fin-toolbar">
        <div className="fin-filters">
          <YearSelect value={url.anio} onChange={(anio) => updateUrl({ anio })} />
          <div className="fin-segmented" role="group" aria-label={t('finances.movementType')}>
            {['', 'ingreso', 'gasto'].map((tipo) => (
              <button key={tipo || 'all'} type="button" className={url.tipo === tipo ? 'is-active' : ''} aria-pressed={url.tipo === tipo}
                onClick={() => updateUrl({ tipo, categoria: '' })}>
                {tipo === '' ? t('finances.all') : tipo === 'ingreso' ? t('finances.incomePlural') : t('finances.expensePlural')}
              </button>
            ))}
          </div>
          <label className="fin-select">
            <span className="fb-sr-only">{t('finances.category')}</span>
            <select value={url.categoria} onChange={(e) => updateUrl({ categoria: e.target.value })}>
              <option value="">{t('finances.allCategories')}</option>
              {categories.map((c) => <option key={c} value={c}>{t(`finances.categories.${c}`)}</option>)}
            </select>
          </label>
        </div>
        <div className="fin-head-actions">
          <button type="button" className="fb-btn fb-btn--secondary" onClick={() => updateUrl({ nuevo: 'ingreso' })}><IconPlus aria-hidden />{t('finances.addIncome')}</button>
          <button type="button" className="fb-btn fb-btn--primary" onClick={() => updateUrl({ nuevo: 'gasto' })}><IconPlus aria-hidden />{t('finances.addExpense')}</button>
        </div>
      </div>

      {(query.error || error) && <div className="fin-alert fin-alert--error">{query.error || error}</div>}
      {successMsg && <div className="fin-alert fin-alert--success" role="status">{successMsg}</div>}

      {!data ? (
        <div className="fin-skeleton" aria-busy="true">{[1, 2, 3].map((i) => <div key={i} />)}</div>
      ) : (
        <>
          <section className="fin-kpis fin-kpis--3">
            <article className="fin-kpi fin-kpi--success">
              <span className="fin-kpi-label">{t('finances.incomePlural')}</span>
              <strong className="fin-kpi-value">{fmt.eur(data.totales.ingresos)}</strong>
            </article>
            <article className="fin-kpi fin-kpi--danger">
              <span className="fin-kpi-label">{t('finances.expensePlural')}</span>
              <strong className="fin-kpi-value">{fmt.eur(data.totales.gastos)}</strong>
            </article>
            <article className="fin-kpi">
              <span className="fin-kpi-label">{t('finances.balance')}</span>
              <strong className={`fin-kpi-value ${data.totales.saldo < 0 ? 'fin-text-negative' : ''}`}>{fmt.eur(data.totales.saldo)}</strong>
              <span className="fin-kpi-sub">{t('finances.balanceHint')}</span>
            </article>
          </section>

          <section className="fin-card">
            {data.movements.length === 0 ? (
              <div className="fin-empty-state fin-empty-state--inline">
                <h2>{t('finances.noMovementsTitle')}</h2>
                <p>{t('finances.noMovementsDesc')}</p>
              </div>
            ) : (
              <div className="fin-table-wrap">
                <table className="fin-table fin-table--movements">
                  <thead>
                    <tr>
                      <th>{t('finances.date')}</th>
                      <th>{t('finances.concept')}</th>
                      <th>{t('finances.category')}</th>
                      <th className="num">{t('finances.amount')}</th>
                      <th aria-label={t('finances.actions')} />
                    </tr>
                  </thead>
                  <tbody>
                    {data.movements.map((m) => (
                      <tr key={m.id}>
                        <td className="fin-nowrap">{fmt.date(m.fecha)}</td>
                        <td>
                          <strong>{m.concepto}</strong>
                          <span className="fin-sub">
                            {[m.metodo && t(`finances.methods.${m.metodo}`), m.creado_por && t('finances.createdBy', { name: m.creado_por })].filter(Boolean).join(' · ')}
                          </span>
                          {m.notas && <span className="fin-sub fin-notes-inline">{m.notas}</span>}
                        </td>
                        <td><span className={`fin-cat-badge fin-cat-badge--${m.tipo}`}>{t(`finances.categories.${m.categoria}`)}</span></td>
                        <td className={`num fin-strong ${m.tipo === 'gasto' ? 'fin-text-negative' : 'fin-text-positive'}`}>
                          {m.tipo === 'gasto' ? '− ' : '+ '}{fmt.eur(m.importe)}
                        </td>
                        <td className="num fin-row-actions">
                          <button type="button" className="fin-icon-btn" onClick={() => setEditing(m)} aria-label={t('finances.editMovement')} title={t('finances.editMovement')}><IconEdit /></button>
                          <button type="button" className="fin-icon-btn fin-danger" onClick={() => handleDelete(m)} aria-label={t('finances.deleteMovement')} title={t('finances.deleteMovement')}><IconTrash /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {modalOpen && (
        <MovementModal
          key={editing?.id ?? creatingType}
          movement={editing}
          initialType={creatingType ?? 'gasto'}
          onClose={closeModal}
          onSave={handleSave}
        />
      )}
    </div>
  )
}
