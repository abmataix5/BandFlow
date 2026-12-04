import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconPlus } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useQuery } from '../../../hooks/useQuery'
import { fetchRemesas } from '../../../services/finances/duesService'
import FinanzasTabs from './FinanzasTabs'
import NewRemesaModal from './NewRemesaModal'
import { useFinanceFormat } from './financeFormat'
import './Finanzas.scss'
import './Dues.scss'

/** Tesorería · Remesas SEPA de cuotas. */
export default function RemesasPage() {
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const navigate = useNavigate()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const [creating, setCreating] = useState(false)

  const query = useQuery(slug && token ? JSON.stringify(['remesas', slug]) : null, (signal) => fetchRemesas(token, slug, { signal }), null)
  const data = query.data

  return (
    <div className="fin-page">
      <FinanzasTabs />

      <div className="fin-toolbar">
        <p className="dues-help">{t('dues.remesasIntro')}</p>
        <div className="fin-head-actions">
          <button type="button" className="fb-btn fb-btn--primary" onClick={() => setCreating(true)} disabled={!data?.sepa.configurado}>
            <IconPlus aria-hidden />{t('dues.newRemesa')}
          </button>
        </div>
      </div>

      {query.error && <div className="fin-alert fin-alert--error">{query.error}</div>}
      {data && !data.sepa.configurado && (
        <div className="fin-alert dues-warning">{t('dues.sepaMissing')} <Link to="/admin/finanzas/socios">{t('dues.sepaConfigureInSocios')}</Link></div>
      )}

      {!data ? <div className="fin-skeleton" aria-busy="true"><div /><div /></div> : (
        <section className="fin-card">
          {data.remesas.length === 0 ? (
            <div className="fin-empty-state fin-empty-state--inline">
              <h2>{t('dues.noRemesasTitle')}</h2>
              <p>{t('dues.noRemesasDesc')}</p>
            </div>
          ) : (
            <div className="fin-table-wrap">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>{t('dues.collectionDate')}</th>
                    <th>{t('dues.concept')}</th>
                    <th className="num">{t('dues.receipts')}</th>
                    <th className="num">{t('finances.amount')}</th>
                    <th>{t('dues.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.remesas.map((r) => (
                    <tr key={r.id} className="dues-click" onClick={() => navigate(`/admin/finanzas/remesas/${r.id}`)}>
                      <td className="fin-nowrap">{fmt.date(r.fecha_cobro)}</td>
                      <td><strong>{r.concepto}</strong>{r.devueltos > 0 && <span className="fin-sub dues-bad">{t('dues.returnedCount', { count: r.devueltos })}</span>}</td>
                      <td className="num">{r.num_recibos}</td>
                      <td className="num fin-strong">{fmt.eur(r.estado === 'cobrada' ? r.cobrado : r.total)}</td>
                      <td><span className={`dues-status dues-status--${r.estado}`}>{t(`dues.remesaStatus.${r.estado}`)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {creating && data && (
        <NewRemesaModal token={token} slug={slug} minDate={data.fecha_minima} onClose={() => setCreating(false)}
          onCreated={(remesa) => navigate(`/admin/finanzas/remesas/${remesa.id}`)} />
      )}
    </div>
  )
}
