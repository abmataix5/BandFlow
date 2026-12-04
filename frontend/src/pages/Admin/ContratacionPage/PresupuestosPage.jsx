import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconPlus } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useQuery } from '../../../hooks/useQuery'
import { useUrlState } from '../../../hooks/useUrlState'
import { fetchQuotes } from '../../../services/contracting/contractingService'
import { useFinanceFormat } from '../Finanzas/financeFormat'
import ContratacionTabs from './ContratacionTabs'
import QuoteStatus from './QuoteStatus'
import { QUOTE_STATES } from './constants'
import '../Finanzas/Finanzas.scss'
import './Contratacion.scss'

/** Contratación · Presupuestos y contratos. */
export default function PresupuestosPage() {
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const navigate = useNavigate()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const [url, updateUrl] = useUrlState({ estado: '' })

  const query = useQuery(
    slug && token ? JSON.stringify(['quotes', slug, url.estado]) : null,
    (signal) => fetchQuotes(token, slug, { estado: url.estado }, { signal }),
    null,
  )
  const data = query.data

  return (
    <div className="fin-page ct-page">
      <ContratacionTabs />

      <div className="fin-toolbar">
        <div className="fin-filters">
          <div className="fin-segmented" role="group" aria-label={t('contracting.status')}>
            {['', ...QUOTE_STATES].map((estado) => (
              <button key={estado || 'all'} type="button" className={url.estado === estado ? 'is-active' : ''} aria-pressed={url.estado === estado} onClick={() => updateUrl({ estado })}>
                {estado ? t(`contracting.statesPlural.${estado}`) : t('finances.all')}
              </button>
            ))}
          </div>
        </div>
        <div className="fin-head-actions">
          <Link to="/admin/contratacion/presupuestos/nuevo" className="fb-btn fb-btn--primary"><IconPlus aria-hidden />{t('contracting.newQuote')}</Link>
        </div>
      </div>

      {query.error && <div className="fin-alert fin-alert--error">{query.error}</div>}

      {!data ? (
        <div className="fin-skeleton" aria-busy="true">{[1, 2, 3].map((i) => <div key={i} />)}</div>
      ) : (
        <>
          <section className="fin-kpis fin-kpis--3">
            <article className="fin-kpi">
              <span className="fin-kpi-label">{t('contracting.awaitingAnswer')}</span>
              <strong className="fin-kpi-value">{fmt.eur(data.resumen.importe_pendiente)}</strong>
              <span className="fin-kpi-sub">{t('contracting.quotesCount', { count: data.resumen.pendientes })}</span>
            </article>
            <article className="fin-kpi fin-kpi--success">
              <span className="fin-kpi-label">{t('contracting.acceptedAmount')}</span>
              <strong className="fin-kpi-value">{fmt.eur(data.resumen.importe_aceptado)}</strong>
              <span className="fin-kpi-sub">{t('contracting.quotesCount', { count: data.resumen.aceptados })}</span>
            </article>
            <article className="fin-kpi">
              <span className="fin-kpi-label">{t('contracting.acceptanceRate')}</span>
              <strong className="fin-kpi-value">{data.resumen.tasa_aceptacion === null ? '—' : `${data.resumen.tasa_aceptacion} %`}</strong>
              <span className="fin-kpi-sub">{t('contracting.acceptanceRateHint')}</span>
            </article>
          </section>

          <section className="fin-card">
            {data.quotes.length === 0 ? (
              <div className="fin-empty-state fin-empty-state--inline">
                <h2>{t('contracting.emptyTitle')}</h2>
                <p>{t('contracting.emptyDesc')}</p>
                <Link to="/admin/contratacion/presupuestos/nuevo" className="fb-btn fb-btn--primary"><IconPlus aria-hidden />{t('contracting.newQuote')}</Link>
              </div>
            ) : (
              <div className="fin-table-wrap">
                <table className="fin-table ct-table">
                  <thead>
                    <tr>
                      <th>{t('contracting.number')}</th>
                      <th>{t('contracting.quoteTitle')}</th>
                      <th>{t('contracting.client')}</th>
                      <th>{t('contracting.eventDate')}</th>
                      <th className="num">{t('contracting.total')}</th>
                      <th>{t('contracting.status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.quotes.map((q) => (
                      <tr key={q.id} className="ct-row" onClick={() => navigate(`/admin/contratacion/presupuestos/${q.id}`)}>
                        <td className="fin-nowrap"><strong>{q.numero}</strong></td>
                        <td>{q.titulo}{q.lugar && <span className="fin-sub">{q.lugar}</span>}</td>
                        <td>{q.cliente?.nombre ?? '—'}</td>
                        <td className="fin-nowrap">{q.fecha_evento ? fmt.date(q.fecha_evento.slice(0, 10)) : '—'}</td>
                        <td className="num fin-strong">{fmt.eur(q.total)}</td>
                        <td><QuoteStatus quote={q} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
