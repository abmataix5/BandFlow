import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconCash, IconChevronRight, IconPlus } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useQuery } from '../../../hooks/useQuery'
import { fromHere } from '../../../hooks/useBackNavigation'
import { useScrollRestoration } from '../../../hooks/useScrollRestoration'
import { fetchPayouts } from '../../../services/finances/financeService'
import FinanzasTabs from './FinanzasTabs'
import { useFinanceFormat } from './financeFormat'
import './Finanzas.scss'

/** Tesorería · Pagas a los músicos. */
export default function PagasPage() {
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const location = useLocation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug

  const query = useQuery(slug && token ? `payouts:${slug}` : null, (signal) => fetchPayouts(token, slug, { signal }), null)
  useScrollRestoration(!query.loading && query.data !== null)
  const payouts = query.data

  return (
    <div className="fin-page">
      <FinanzasTabs />

      <div className="fin-toolbar">
        <p className="fin-toolbar-hint">{t('finances.payoutsHint')}</p>
        <Link to="/admin/finanzas/pagas/nueva" state={fromHere(location)} className="fb-btn fb-btn--primary">
          <IconPlus aria-hidden />
          {t('finances.newPayout')}
        </Link>
      </div>

      {query.error && <div className="fin-alert fin-alert--error">{query.error}</div>}

      {!payouts ? (
        <div className="fin-skeleton" aria-busy="true">{[1, 2, 3].map((i) => <div key={i} />)}</div>
      ) : payouts.length === 0 ? (
        <section className="fin-card fin-empty-state">
          <span className="fin-empty-icon" aria-hidden><IconCash /></span>
          <h2>{t('finances.noPayoutsTitle')}</h2>
          <p>{t('finances.noPayoutsDesc')}</p>
          <Link to="/admin/finanzas/pagas/nueva" state={fromHere(location)} className="fb-btn fb-btn--primary">
            <IconPlus aria-hidden />
            {t('finances.newPayout')}
          </Link>
        </section>
      ) : (
        <ul className="fin-payouts">
          {payouts.map((p) => (
            <li key={p.id}>
              <Link to={`/admin/finanzas/pagas/${p.id}`} state={fromHere(location)} className="fin-payout-card">
                <div className="fin-payout-main">
                  <span className={`fb-badge ${p.estado === 'pagada' ? 'fb-badge--success' : 'fb-badge--warning'}`}>
                    {t(`finances.payoutStatus.${p.estado}`)}
                  </span>
                  <h2>{p.nombre}</h2>
                  <span className="fin-sub">
                    {t('finances.actsCount', { count: p.actos })} ·{' '}
                    {p.estado === 'pagada' ? t('finances.paidOn', { date: fmt.date(p.pagada_at) }) : t('finances.createdOn', { date: fmt.date(p.created_at) })}
                  </span>
                </div>
                <dl className="fin-payout-figures">
                  <div><dt>{t('finances.invoiced')}</dt><dd>{fmt.eur(p.importe)}</dd></div>
                  <div><dt>{t('finances.toMusicians')}</dt><dd className="fin-text-accent">{fmt.eur(p.a_musicos)}</dd></div>
                  <div><dt>{t('finances.bandProfit')}</dt><dd>{fmt.eur(p.beneficio_banda)}</dd></div>
                </dl>
                <IconChevronRight className="fin-payout-chevron" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
