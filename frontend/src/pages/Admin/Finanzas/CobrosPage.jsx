import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconCash, IconCheckCircle, IconEuro, IconFlag as IconAlert, IconPulse, IconSearch } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useQuery } from '../../../hooks/useQuery'
import { useUrlState } from '../../../hooks/useUrlState'
import { useScrollRestoration } from '../../../hooks/useScrollRestoration'
import { fetchFinanceSummary } from '../../../services/finances/financeService'
import { fetchEvent, updateEventPayment } from '../../../services/events/eventService'
import { useFlashMessage } from '../../../hooks/useFlashMessage'
import EventPaymentModal from '../../../components/EventPaymentModal/EventPaymentModal'
import FinanzasTabs from './FinanzasTabs'
import YearSelect, { CURRENT_YEAR } from './YearSelect'
import { useFinanceFormat, WARNING_KEYS } from './financeFormat'
import './Finanzas.scss'

const URL_DEFAULTS = { anio: CURRENT_YEAR, estado: '' }
const STATUSES = ['cobrado', 'pendiente', 'sin_importe', 'proximo']
const STATUS_BADGE = { cobrado: 'success', pendiente: 'warning', sin_importe: 'danger', proximo: '' }

/** Tesorería · Resumen de cobros de los actos de calle. */
export default function CobrosPage() {
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const [url, updateUrl] = useUrlState(URL_DEFAULTS)
  const year = url.anio === 'todos' ? null : url.anio
  const [paymentEvent, setPaymentEvent] = useState(null)
  const [openError, setOpenError] = useState('')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [successMsg, flash] = useFlashMessage()

  const query = useQuery(
    slug && token ? JSON.stringify([slug, year]) : null,
    (signal) => fetchFinanceSummary(token, slug, { year }, { signal }),
    null,
  )
  useScrollRestoration(!query.loading && query.data !== null)

  const summary = query.data
  const totals = summary?.totales
  const term = search.trim().toLowerCase()
  const rows = (summary?.actos ?? []).filter(
    (row) => (!url.estado || row.estado === url.estado) && (!term || `${row.nombre} ${row.lugar ?? ''}`.toLowerCase().includes(term)),
  )

  const openPayment = async (eventId) => {
    setOpenError('')
    try {
      setPaymentEvent(await fetchEvent(token, slug, eventId))
    } catch (err) {
      setOpenError(err.message)
    }
  }

  // Marca un acto pendiente como cobrado sin abrir la ventana completa.
  const markCollected = async (row) => {
    setBusyId(row.id)
    setOpenError('')
    try {
      await updateEventPayment(token, slug, row.id, { pagado: true })
      flash(t('finances.markedCollected', { name: row.nombre }))
      query.reload()
    } catch (err) {
      setOpenError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="fin-page">
      <FinanzasTabs />

      <div className="fin-toolbar">
        <YearSelect value={url.anio} years={summary?.years ?? []} onChange={(anio) => updateUrl({ anio })} />
        <p className="fin-toolbar-hint">{t('finances.collectionsHint')}</p>
      </div>

      {(query.error || openError) && <div className="fin-alert fin-alert--error">{query.error || openError}</div>}
      {successMsg && <div className="fin-alert fin-alert--success" role="status">{successMsg}</div>}

      {!summary ? (
        <div className="fin-skeleton" aria-busy="true">
          {[1, 2, 3, 4].map((i) => <div key={i} />)}
        </div>
      ) : (
        <>
          <section className="fin-kpis" aria-label={t('finances.kpisLabel')}>
            <article className="fin-kpi">
              <span className="fin-kpi-label" title={t('finances.invoicedHelp')}>{t('finances.invoiced')}</span>
              <strong className="fin-kpi-value">{fmt.eur(totals.facturado)}</strong>
              <span className="fin-kpi-sub">{t('finances.actsCount', { count: totals.actos })}</span>
            </article>
            <article className="fin-kpi fin-kpi--success">
              <span className="fin-kpi-label"><IconCheckCircle aria-hidden />{t('finances.collected')}</span>
              <strong className="fin-kpi-value">{fmt.eur(totals.cobrado)}</strong>
              <span className="fin-kpi-sub">{totals.facturado > 0 ? t('finances.percentOfInvoiced', { pct: Math.round((totals.cobrado / totals.facturado) * 100) }) : '—'}</span>
            </article>
            <article className="fin-kpi fin-kpi--warning">
              <span className="fin-kpi-label"><IconPulse aria-hidden />{t('finances.pending')}</span>
              <strong className="fin-kpi-value">{fmt.eur(totals.pendiente)}</strong>
              <span className="fin-kpi-sub">{t('finances.actsCount', { count: totals.actos_pendientes })}</span>
            </article>
            <article className="fin-kpi fin-kpi--accent">
              <span className="fin-kpi-label" title={t('finances.bandProfitHelp')}><IconEuro aria-hidden />{t('finances.bandProfit')}</span>
              <strong className="fin-kpi-value">{fmt.eur(totals.beneficio_banda)}</strong>
              <span className="fin-kpi-sub">{t('finances.transportTotal', { amount: fmt.eur(totals.transporte) })}</span>
            </article>
            <article className="fin-kpi">
              <span className="fin-kpi-label"><IconCash aria-hidden />{t('finances.toMusicians')}</span>
              <strong className="fin-kpi-value">{fmt.eur(totals.musicos)}</strong>
              <span className="fin-kpi-sub">
                {t('finances.paidPending', { paid: fmt.eur(totals.musicos_pagado), pending: fmt.eur(totals.musicos_pendiente) })}
              </span>
            </article>
          </section>

          {(totals.actos_sin_importe > 0 || totals.actos_sin_paga > 0) && (
            <div className="fin-alert">
              <IconAlert aria-hidden />
              <span>
                {totals.actos_sin_importe > 0 && t('finances.alertNoAmount', { count: totals.actos_sin_importe })}
                {totals.actos_sin_importe > 0 && totals.actos_sin_paga > 0 && ' · '}
                {totals.actos_sin_paga > 0 && t('finances.alertNoPayout', { count: totals.actos_sin_paga })}
              </span>
              {totals.actos_sin_paga > 0 && (
                <Link to="/admin/finanzas/pagas/nueva" className="fin-alert-link">{t('finances.createPayout')}</Link>
              )}
            </div>
          )}

          {summary.meses.length > 0 && (
            <section className="fin-card">
              <h2 className="fin-card-title">{t('finances.byMonth')}</h2>
              <div className="fin-table-wrap">
                <table className="fin-table">
                  <thead>
                    <tr>
                      <th>{t('finances.month')}</th>
                      <th className="num">{t('finances.acts')}</th>
                      <th className="num">{t('finances.invoiced')}</th>
                      <th className="num">{t('finances.collected')}</th>
                      <th className="num">{t('finances.pending')}</th>
                      <th className="num">{t('finances.bandProfit')}</th>
                      <th className="num">{t('finances.toMusicians')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.meses.map((m) => (
                      <tr key={m.mes}>
                        <td className="fin-capitalize">{fmt.month(m.mes)}</td>
                        <td className="num">{m.actos}</td>
                        <td className="num">{fmt.eur(m.facturado)}</td>
                        <td className="num">{fmt.eur(m.cobrado)}</td>
                        <td className={`num ${m.pendiente > 0 ? 'fin-text-warning' : ''}`}>{fmt.eur(m.pendiente)}</td>
                        <td className="num">{fmt.eur(m.beneficio_banda)}</td>
                        <td className="num">{fmt.eur(m.musicos)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="fin-card">
            <div className="fin-card-head">
              <h2 className="fin-card-title">{t('finances.streetActs')}</h2>
              <label className="fin-search">
                <IconSearch aria-hidden />
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('finances.searchAct')} aria-label={t('finances.searchAct')} />
              </label>
              <div className="fin-chips" role="group" aria-label={t('finances.filterByStatus')}>
                <button type="button" className={`fin-chip ${!url.estado ? 'is-active' : ''}`} onClick={() => updateUrl({ estado: '' })}>
                  {t('finances.all')}
                </button>
                {STATUSES.map((s) => (
                  <button key={s} type="button" className={`fin-chip ${url.estado === s ? 'is-active' : ''}`} onClick={() => updateUrl({ estado: s })}>
                    {t(`finances.status.${s}`)}
                  </button>
                ))}
              </div>
            </div>

            {rows.length === 0 ? (
              <p className="fin-empty">{t('finances.noActs')}</p>
            ) : (
              <div className="fin-table-wrap">
                <table className="fin-table fin-table--acts">
                  <thead>
                    <tr>
                      <th>{t('finances.act')}</th>
                      <th>{t('finances.statusLabel')}</th>
                      <th className="num">{t('finances.amount')}</th>
                      <th className="num">{t('finances.bandProfit')}</th>
                      <th className="num">{t('finances.toMusicians')}</th>
                      <th>{t('finances.payout')}</th>
                      <th aria-label={t('finances.actions')} />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <strong>{row.nombre}</strong>
                          <span className="fin-sub">
                            {fmt.date(row.fecha_hora)}
                            {row.forma_pago && ` · ${row.forma_pago}`}
                            {row.cobrado_por && ` · ${t('finances.collectedBy', { name: row.cobrado_por })}`}
                          </span>
                          {row.avisos.filter((a) => a !== 'no_cobrado' && a !== 'sin_importe').map((a) => (
                            <span key={a} className="fin-warning-tag">{t(WARNING_KEYS[a])}</span>
                          ))}
                        </td>
                        <td>
                          <span className={`fb-badge ${STATUS_BADGE[row.estado] ? `fb-badge--${STATUS_BADGE[row.estado]}` : ''}`}>
                            {t(`finances.status.${row.estado}`)}
                          </span>
                        </td>
                        <td className="num">{row.importe > 0 ? fmt.eur(row.importe) : '—'}</td>
                        <td className="num">{row.importe > 0 ? fmt.eur(row.beneficio_banda) : '—'}</td>
                        <td className="num">{row.importe > 0 ? fmt.eur(row.musicos) : '—'}</td>
                        <td>
                          {row.paga ? (
                            <Link to={`/admin/finanzas/pagas/${row.paga.id}`} className="fin-link">
                              {row.paga.nombre}
                              <span className="fin-sub">{t(`finances.payoutStatus.${row.paga.estado}`)}</span>
                            </Link>
                          ) : (
                            <span className="fin-muted">—</span>
                          )}
                        </td>
                        <td className="num fin-row-actions">
                          {row.estado === 'pendiente' && (
                            <button type="button" className="fb-btn fb-btn--primary fb-btn--sm" disabled={busyId === row.id} onClick={() => markCollected(row)}>
                              <IconCheckCircle aria-hidden />
                              {t('finances.markCollected')}
                            </button>
                          )}
                          <button type="button" className="fb-btn fb-btn--secondary fb-btn--sm" onClick={() => openPayment(row.id)}>
                            {row.importe > 0 ? t('finances.editCollection') : t('finances.registerCollection')}
                          </button>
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

      {paymentEvent && (
        <EventPaymentModal
          event={paymentEvent}
          association={currentAssociation}
          token={token}
          onClose={() => setPaymentEvent(null)}
          onSuccess={() => query.reload()}
        />
      )}
    </div>
  )
}
