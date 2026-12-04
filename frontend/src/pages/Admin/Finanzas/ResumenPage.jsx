import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  IconArrowRight,
  IconCash,
  IconCheckCircle,
  IconEuro,
  IconFlag,
  IconPlus,
} from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { fromHere } from '../../../hooks/useBackNavigation'
import { useQuery } from '../../../hooks/useQuery'
import { useScrollRestoration } from '../../../hooks/useScrollRestoration'
import { useUrlState } from '../../../hooks/useUrlState'
import { fetchFinanceOverview } from '../../../services/finances/financeService'
import FinanzasTabs from './FinanzasTabs'
import YearSelect, { CURRENT_YEAR } from './YearSelect'
import { useFinanceFormat } from './financeFormat'
import './Finanzas.scss'

const URL_DEFAULTS = { anio: CURRENT_YEAR }

/** Lista de importes por categoría con su peso sobre el total. */
function CategoryList({ title, rows, total, tone, emptyText, fmt, t }) {
  return (
    <section className="fin-card">
      <div className="fin-card-head">
        <h2 className="fin-card-title">{title}</h2>
        <strong className={`fin-card-total fin-card-total--${tone}`}>{fmt.eur(total)}</strong>
      </div>
      {rows.length === 0 ? (
        <p className="fin-empty">{emptyText}</p>
      ) : (
        <ul className="fin-cats">
          {rows.map((row) => {
            const share = total > 0 ? Math.round((row.importe / total) * 100) : 0
            return (
              <li key={row.key}>
                <div className="fin-cats-row">
                  <span>
                    {row.label}
                    {row.hint && <span className="fin-sub">{row.hint}</span>}
                  </span>
                  <span className="fin-cats-amount">
                    <strong>{fmt.eur(row.importe)}</strong>
                    <span className="fin-sub">{t('finances.shareOfTotal', { pct: share })}</span>
                  </span>
                </div>
                <span className={`fin-meter fin-meter--${tone}`} aria-hidden><i style={{ width: `${share}%` }} /></span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** Tesorería · Resumen del año. */
export default function ResumenPage() {
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const location = useLocation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const [url, updateUrl] = useUrlState(URL_DEFAULTS)
  const year = url.anio === 'todos' ? null : url.anio

  const query = useQuery(
    slug && token ? JSON.stringify(['overview', slug, year]) : null,
    (signal) => fetchFinanceOverview(token, slug, { year }, { signal }),
    null,
  )
  useScrollRestoration(!query.loading && query.data !== null)
  const data = query.data

  const periodLabel = year ?? t('finances.allYears').toLowerCase()

  return (
    <div className="fin-page">
      <FinanzasTabs />

      <div className="fin-toolbar">
        <YearSelect value={url.anio} years={data?.years ?? []} onChange={(anio) => updateUrl({ anio })} />
        <p className="fin-toolbar-hint">{t('finances.summaryHint')}</p>
      </div>

      {query.error && <div className="fin-alert fin-alert--error">{query.error}</div>}

      {!data ? (
        <div className="fin-skeleton" aria-busy="true">{[1, 2, 3].map((i) => <div key={i} />)}</div>
      ) : (
        <>
          {/* Resultado: una suma que se lee de izquierda a derecha */}
          <section className="fin-result" aria-labelledby="fin-result-title">
            <div className="fin-result-head">
              <h2 id="fin-result-title">{t('finances.resultTitle', { period: periodLabel })}</h2>
              <strong className={`fin-result-total ${data.resultado.total < 0 ? 'is-negative' : ''}`}>
                {fmt.eur(data.resultado.total)}
              </strong>
            </div>
            <ol className="fin-equation">
              <li>
                <span>{t('finances.resultActs')}</span>
                <strong>{fmt.eur(data.resultado.beneficio_actos)}</strong>
              </li>
              <li className="fin-equation-op" aria-hidden>+</li>
              <li>
                <span>{t('finances.resultOtherIncome')}</span>
                <strong>{fmt.eur(data.resultado.otros_ingresos)}</strong>
              </li>
              <li className="fin-equation-op" aria-hidden>−</li>
              <li>
                <span>{t('finances.resultExpenses')}</span>
                <strong>{fmt.eur(data.resultado.gastos)}</strong>
              </li>
            </ol>
            <p className="fin-result-note">{t('finances.resultNote')}</p>
          </section>

          {/* Pendientes: cada tarjeta lleva a donde se resuelve */}
          <section aria-labelledby="fin-pending-title">
            <h2 id="fin-pending-title" className="fin-section-title">{t('finances.pendingTitle')}</h2>
            <div className="fin-todo">
              <Link to={`/admin/finanzas/cobros?anio=${url.anio}&estado=pendiente`} className={`fin-todo-card ${data.pendiente.cobro > 0 ? 'is-warning' : 'is-ok'}`}>
                <span className="fin-todo-icon" aria-hidden><IconEuro /></span>
                <span className="fin-todo-label">{t('finances.todoCollect')}</span>
                <strong>{fmt.eur(data.pendiente.cobro)}</strong>
                <span className="fin-sub">
                  {data.pendiente.actos_por_cobrar > 0
                    ? t('finances.todoCollectDesc', { count: data.pendiente.actos_por_cobrar, profit: fmt.eur(data.pendiente.beneficio_por_cobrar) })
                    : t('finances.allClear')}
                </span>
              </Link>
              <Link to="/admin/finanzas/pagas" className={`fin-todo-card ${data.pendiente.pagar_musicos > 0 ? 'is-warning' : 'is-ok'}`}>
                <span className="fin-todo-icon" aria-hidden><IconCash /></span>
                <span className="fin-todo-label">{t('finances.todoPayMusicians')}</span>
                <strong>{fmt.eur(data.pendiente.pagar_musicos)}</strong>
                <span className="fin-sub">
                  {data.pendiente.pagas_borrador > 0 ? t('finances.todoDraftPayouts', { count: data.pendiente.pagas_borrador }) : t('finances.todoPayMusiciansDesc')}
                </span>
              </Link>
              <Link to="/admin/finanzas/pagas/nueva" state={fromHere(location)} className={`fin-todo-card ${data.pendiente.actos_sin_paga > 0 ? 'is-warning' : 'is-ok'}`}>
                <span className="fin-todo-icon" aria-hidden><IconFlag /></span>
                <span className="fin-todo-label">{t('finances.todoWithoutPayout')}</span>
                <strong>{data.pendiente.actos_sin_paga}</strong>
                <span className="fin-sub">{data.pendiente.actos_sin_paga > 0 ? t('finances.todoWithoutPayoutDesc') : t('finances.allClear')}</span>
              </Link>
              <Link to={`/admin/finanzas/cobros?anio=${url.anio}&estado=sin_importe`} className={`fin-todo-card ${data.pendiente.actos_sin_importe > 0 ? 'is-warning' : 'is-ok'}`}>
                <span className="fin-todo-icon" aria-hidden><IconCheckCircle /></span>
                <span className="fin-todo-label">{t('finances.todoWithoutAmount')}</span>
                <strong>{data.pendiente.actos_sin_importe}</strong>
                <span className="fin-sub">{data.pendiente.actos_sin_importe > 0 ? t('finances.todoWithoutAmountDesc') : t('finances.allClear')}</span>
              </Link>
            </div>
          </section>

          <div className="fin-two-cols">
            <CategoryList
              title={t('finances.incomeTitle')}
              tone="income"
              total={data.resultado.beneficio_actos + data.resultado.otros_ingresos}
              rows={[
                ...(data.resultado.beneficio_actos > 0
                  ? [{ key: 'actos', label: t('finances.streetActsProfit'), hint: t('finances.streetActsProfitHint', { count: data.actos.actos - data.actos.actos_pendientes - data.actos.actos_sin_importe - data.actos.actos_proximos }), importe: data.resultado.beneficio_actos }]
                  : []),
                ...data.ingresos_por_categoria.map((c) => ({ key: c.categoria, label: t(`finances.categories.${c.categoria}`), hint: t('finances.movementsCount', { count: c.movimientos }), importe: c.importe })),
              ]}
              emptyText={t('finances.noIncome')}
              fmt={fmt}
              t={t}
            />
            <CategoryList
              title={t('finances.expensesTitle')}
              tone="expense"
              total={data.resultado.gastos}
              rows={data.gastos_por_categoria.map((c) => ({ key: c.categoria, label: t(`finances.categories.${c.categoria}`), hint: t('finances.movementsCount', { count: c.movimientos }), importe: c.importe }))}
              emptyText={t('finances.noExpenses')}
              fmt={fmt}
              t={t}
            />
          </div>

          {data.meses.length > 0 && (
            <section className="fin-card">
              <h2 className="fin-card-title">{t('finances.byMonth')}</h2>
              <div className="fin-table-wrap">
                <table className="fin-table">
                  <thead>
                    <tr>
                      <th>{t('finances.month')}</th>
                      <th className="num">{t('finances.resultActs')}</th>
                      <th className="num">{t('finances.resultOtherIncome')}</th>
                      <th className="num">{t('finances.resultExpenses')}</th>
                      <th className="num">{t('finances.result')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.meses.map((m) => (
                      <tr key={m.mes}>
                        <td className="fin-capitalize">{fmt.month(m.mes)}</td>
                        <td className="num">{fmt.eur(m.actos)}</td>
                        <td className="num">{fmt.eur(m.ingresos)}</td>
                        <td className="num">{m.gastos > 0 ? `− ${fmt.eur(m.gastos)}` : fmt.eur(0)}</td>
                        <td className={`num fin-strong ${m.resultado < 0 ? 'fin-text-negative' : 'fin-text-positive'}`}>{fmt.eur(m.resultado)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>{t('finances.total')}</td>
                      <td className="num">{fmt.eur(data.resultado.beneficio_actos)}</td>
                      <td className="num">{fmt.eur(data.resultado.otros_ingresos)}</td>
                      <td className="num">− {fmt.eur(data.resultado.gastos)}</td>
                      <td className="num">{fmt.eur(data.resultado.total)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          )}

          <section className="fin-card">
            <div className="fin-card-head">
              <h2 className="fin-card-title">{t('finances.latestMovements')}</h2>
              <div className="fin-head-actions">
                <Link to={`/admin/finanzas/movimientos?nuevo=ingreso`} className="fb-btn fb-btn--secondary fb-btn--sm"><IconPlus aria-hidden />{t('finances.addIncome')}</Link>
                <Link to={`/admin/finanzas/movimientos?nuevo=gasto`} className="fb-btn fb-btn--secondary fb-btn--sm"><IconPlus aria-hidden />{t('finances.addExpense')}</Link>
              </div>
            </div>
            {data.ultimos_movimientos.length === 0 ? (
              <p className="fin-empty">{t('finances.noMovementsYet')}</p>
            ) : (
              <ul className="fin-movements-mini">
                {data.ultimos_movimientos.map((m) => (
                  <li key={m.id}>
                    <span className="fin-sub">{fmt.date(m.fecha)}</span>
                    <span className="fin-movements-mini-main">
                      <strong>{m.concepto}</strong>
                      <span className="fin-sub">{t(`finances.categories.${m.categoria}`)}</span>
                    </span>
                    <strong className={m.tipo === 'gasto' ? 'fin-text-negative' : 'fin-text-positive'}>
                      {m.tipo === 'gasto' ? '− ' : '+ '}{fmt.eur(m.importe)}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
            <Link to={`/admin/finanzas/movimientos?anio=${url.anio}`} className="fin-more-link">
              {t('finances.seeAllMovements')}
              <IconArrowRight aria-hidden />
            </Link>
          </section>
        </>
      )}
    </div>
  )
}
