import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  IconArrowLeft,
  IconCheck,
  IconCheckCircle,
  IconCopy,
  IconDocument,
  IconDownload,
  IconEdit,
  IconFlag,
  IconPulse,
  IconSearch,
  IconTrash,
} from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { fromHere, useBackNavigation } from '../../../hooks/useBackNavigation'
import { useQuery } from '../../../hooks/useQuery'
import { useUrlState } from '../../../hooks/useUrlState'
import {
  deletePayout,
  downloadPayoutPdf,
  fetchPayout,
  markPayoutPaid,
  recalculatePayout,
  reopenPayout,
  setAllPayoutMembersPaid,
  setPayoutMemberPaid,
} from '../../../services/finances/financeService'
import { canManage } from '../../../utils/roles'
import { downloadPayoutCsv, musicianMessage } from './payoutExport'
import { useFinanceFormat, WARNING_KEYS } from './financeFormat'
import './Finanzas.scss'

const URL_DEFAULTS = { vista: 'musicos' }

/** Detalle de una paga: totales, reparto por músico y por acto, PDF. */
export default function PagaDetailPage() {
  const { payoutId } = useParams()
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const navigate = useNavigate()
  const location = useLocation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const goBack = useBackNavigation('/admin/finanzas/pagas')
  const [url, updateUrl] = useUrlState(URL_DEFAULTS)

  const [override, setOverride] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState(null)

  const query = useQuery(
    slug && token ? JSON.stringify([slug, payoutId]) : null,
    (signal) => fetchPayout(token, slug, payoutId, { signal }),
    null,
  )
  // Tras una acción se muestra lo que devuelve la API sin volver a pedirlo.
  const payout = override?.id === Number(payoutId) ? override : query.data

  const run = async (key, action) => {
    setBusy(key)
    setError('')
    try {
      const result = await action()
      if (result) setOverride(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  if (!payout) {
    return (
      <div className="fin-page">
        <button type="button" className="fin-back" onClick={goBack}><IconArrowLeft aria-hidden />{t('finances.backToPayouts')}</button>
        {query.error ? <div className="fin-alert fin-alert--error">{query.error}</div> : <div className="fin-skeleton">{[1, 2, 3].map((i) => <div key={i} />)}</div>}
      </div>
    )
  }

  const tt = payout.totales
  const isDraft = payout.estado === 'borrador'
  const notCollected = payout.actos.filter((a) => !a.cobrado).length
  const withoutRollCall = payout.actos.filter((a) => a.avisos.includes('sin_lista')).length
  const musicians = payout.musicos.filter((m) => m.nombre.toLowerCase().includes(search.trim().toLowerCase()))
  const payable = payout.musicos.filter((m) => m.member_id)
  const paidCount = payable.filter((m) => m.pagado).length
  const allPaid = payable.length > 0 && paidCount === payable.length

  // Mensaje listo para pegar en WhatsApp o en un correo.
  const copyMessage = async (musician) => {
    const text = musicianMessage({ payout, musician, association: currentAssociation, fmt, t })
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(musician.member_id ?? musician.nombre)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      window.prompt(t('finances.copyManually'), text)
    }
  }

  const handleDelete = () => {
    if (!window.confirm(t('finances.deletePayoutConfirm', { name: payout.nombre }))) return
    run('delete', async () => {
      await deletePayout(token, slug, payout.id)
      navigate('/admin/finanzas/pagas', { replace: true })
    })
  }

  const handleMarkPaid = () => {
    if (!window.confirm(t('finances.markPaidConfirm'))) return
    run('paid', () => markPayoutPaid(token, slug, payout.id))
  }

  return (
    <div className="fin-page">
      <header className="fin-detail-header">
        <button type="button" className="fin-back" onClick={goBack}>
          <IconArrowLeft aria-hidden />
          {t('finances.backToPayouts')}
        </button>
        <div className="fin-detail-title">
          <span className={`fb-badge ${isDraft ? 'fb-badge--warning' : 'fb-badge--success'}`}>
            {t(`finances.payoutStatus.${payout.estado}`)}
          </span>
          <h1>{payout.nombre}</h1>
          <p className="fin-sub">
            {isDraft
              ? t('finances.calculatedOn', { date: fmt.date(payout.calculada_at) })
              : t('finances.paidOn', { date: fmt.date(payout.pagada_at) })}
            {payout.creada_por && ` · ${t('finances.createdBy', { name: payout.creada_por })}`}
          </p>
          {payout.notas && <p className="fin-notes">{payout.notas}</p>}
        </div>
        <div className="fin-detail-actions">
          <button type="button" className="fb-btn fb-btn--primary" disabled={busy === 'pdf'} onClick={() => run('pdf', () => downloadPayoutPdf(token, slug, payout))}>
            <IconDownload aria-hidden />
            {busy === 'pdf' ? t('finances.generatingPdf') : t('finances.downloadPdf')}
          </button>
          <button type="button" className="fb-btn fb-btn--secondary" onClick={() => downloadPayoutCsv(payout, t)}>
            <IconDocument aria-hidden />
            {t('finances.exportCsv')}
          </button>
          {isDraft ? (
            <>
              <button type="button" className="fb-btn fb-btn--secondary" disabled={!!busy} onClick={() => run('recalc', () => recalculatePayout(token, slug, payout.id))}>
                <IconPulse aria-hidden />
                {busy === 'recalc' ? t('finances.recalculating') : t('finances.recalculate')}
              </button>
              <Link to={`/admin/finanzas/pagas/${payout.id}/editar`} state={fromHere(location)} className="fb-btn fb-btn--secondary">
                <IconEdit aria-hidden />
                {t('finances.editActs')}
              </Link>
              <button type="button" className="fb-btn fb-btn--secondary" disabled={!!busy} onClick={handleMarkPaid}>
                <IconCheckCircle aria-hidden />
                {t('finances.markPaid')}
              </button>
            </>
          ) : (
            <button type="button" className="fb-btn fb-btn--secondary" disabled={!!busy} onClick={() => run('reopen', () => reopenPayout(token, slug, payout.id))}>
              <IconEdit aria-hidden />
              {t('finances.reopen')}
            </button>
          )}
          <button type="button" className="fb-btn fb-btn--ghost fin-danger" disabled={!!busy} onClick={handleDelete} aria-label={t('finances.deletePayout')} title={t('finances.deletePayout')}>
            <IconTrash aria-hidden />
          </button>
        </div>
      </header>

      {error && <div className="fin-alert fin-alert--error">{error}</div>}

      <section className="fin-kpis">
        <article className="fin-kpi">
          <span className="fin-kpi-label">{t('finances.invoiced')}</span>
          <strong className="fin-kpi-value">{fmt.eur(tt.importe)}</strong>
          <span className="fin-kpi-sub">{t('finances.actsCount', { count: tt.actos })}</span>
        </article>
        <article className="fin-kpi">
          <span className="fin-kpi-label">{t('finances.transport')}</span>
          <strong className="fin-kpi-value">{fmt.eur(tt.transporte)}</strong>
          <span className="fin-kpi-sub">{t('finances.carsToDrivers', { amount: fmt.eur(tt.coches) })}</span>
        </article>
        <article className="fin-kpi fin-kpi--accent">
          <span className="fin-kpi-label">{t('finances.bandProfit')}</span>
          <strong className="fin-kpi-value">{fmt.eur(tt.beneficio_banda)}</strong>
          <span className="fin-kpi-sub">{t('finances.bandPlusSurplus', { band: fmt.eur(tt.banda), surplus: fmt.eur(tt.sobrante) })}</span>
        </article>
        <article className="fin-kpi fin-kpi--success">
          <span className="fin-kpi-label">{t('finances.toMusicians')}</span>
          <strong className="fin-kpi-value">{fmt.eur(tt.a_musicos)}</strong>
          <span className="fin-kpi-sub">{t('finances.musiciansCount', { count: tt.musicos })}</span>
        </article>
        <article className={`fin-kpi ${tt.pendiente_musicos > 0 ? 'fin-kpi--warning' : ''}`}>
          <span className="fin-kpi-label">{t('finances.pendingToPay')}</span>
          <strong className="fin-kpi-value">{fmt.eur(tt.pendiente_musicos)}</strong>
          <span className="fin-kpi-sub">{t('finances.alreadyPaid', { amount: fmt.eur(tt.pagado_musicos) })}</span>
        </article>
      </section>

      {(notCollected > 0 || withoutRollCall > 0) && (
        <div className="fin-alert">
          <IconFlag aria-hidden />
          <span>
            {notCollected > 0 && t('finances.alertActsNotCollected', { count: notCollected })}
            {notCollected > 0 && withoutRollCall > 0 && ' · '}
            {withoutRollCall > 0 && t('finances.alertActsNoRollCall', { count: withoutRollCall })}
          </span>
        </div>
      )}

      <section className="fin-card">
        <div className="fin-card-head">
          <div className="fin-segmented" role="tablist">
            <button type="button" role="tab" aria-selected={url.vista === 'musicos'} className={url.vista === 'musicos' ? 'is-active' : ''} onClick={() => updateUrl({ vista: 'musicos' })}>
              {t('finances.byMusician')}
            </button>
            <button type="button" role="tab" aria-selected={url.vista === 'actos'} className={url.vista === 'actos' ? 'is-active' : ''} onClick={() => updateUrl({ vista: 'actos' })}>
              {t('finances.byAct')}
            </button>
          </div>
          {url.vista === 'musicos' && payable.length > 0 && (
            <div className="fin-paid-progress">
              <span>{t('finances.paidProgress', { paid: paidCount, total: payable.length })}</span>
              <span className="fin-meter fin-meter--income" aria-hidden><i style={{ width: `${(paidCount / payable.length) * 100}%` }} /></span>
              <button type="button" className="fin-link-btn" disabled={busy === 'all'} onClick={() => run('all', () => setAllPayoutMembersPaid(token, slug, payout.id, !allPaid))}>
                {allPaid ? t('finances.unmarkAllPaid') : t('finances.markAllPaid')}
              </button>
            </div>
          )}
          {url.vista === 'musicos' && (
            <label className="fin-search">
              <IconSearch aria-hidden />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('finances.searchMusician')} aria-label={t('finances.searchMusician')} />
            </label>
          )}
        </div>

        {url.vista === 'musicos' ? (
          <ul className="fin-musicians">
            {musicians.map((m) => (
              <li key={m.member_id ?? m.nombre} className={m.pagado ? 'is-paid' : ''}>
                <details>
                  <summary>
                    <span className="fin-musician-name">
                      <strong>{m.nombre}</strong>
                      <span className="fin-sub">
                        {t('finances.actsCount', { count: m.num_actos })}
                        {m.coche > 0 && ` · ${t('finances.carIncluded', { amount: fmt.eur(m.coche) })}`}
                      </span>
                    </span>
                    <strong className="fin-musician-total">{fmt.eur(m.total)}</strong>
                  </summary>
                  <table className="fin-table fin-table--compact">
                    <thead>
                      <tr>
                        <th>{t('finances.act')}</th>
                        <th className="num">{t('finances.quota')}</th>
                        <th className="num">%</th>
                        <th className="num">{t('finances.share')}</th>
                        <th className="num">{t('finances.car')}</th>
                        <th className="num">{t('finances.total')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {m.actos.map((a) => (
                        <tr key={`${a.evento}-${a.fecha_hora}`}>
                          <td>{a.evento}<span className="fin-sub">{fmt.date(a.fecha_hora)}{!a.participa && ` · ${t('finances.driverOnly')}`}</span></td>
                          <td className="num">{a.participa ? fmt.eur(a.cuota) : '—'}</td>
                          <td className="num">{a.participa ? `${a.porcentaje} %` : '—'}</td>
                          <td className="num">{fmt.eur(a.reparto)}</td>
                          <td className="num">{a.coche > 0 ? fmt.eur(a.coche) : '—'}</td>
                          <td className="num"><strong>{fmt.eur(a.total)}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
                <div className="fin-musician-actions">
                  <button type="button" className="fin-icon-btn" onClick={() => copyMessage(m)}
                    aria-label={t('finances.copyMessage', { name: m.nombre })} title={t('finances.copyMessage', { name: m.nombre })}>
                    {copiedId === (m.member_id ?? m.nombre) ? <IconCheck /> : <IconCopy />}
                  </button>
                  {m.member_id && (
                    <button type="button" className="fin-icon-btn" disabled={busy === `pdf${m.member_id}`}
                      onClick={() => run(`pdf${m.member_id}`, () => downloadPayoutPdf(token, slug, payout, m))}
                      aria-label={t('finances.downloadMusicianPdf', { name: m.nombre })} title={t('finances.downloadMusicianPdf', { name: m.nombre })}>
                      <IconDownload />
                    </button>
                  )}
                </div>
                {m.member_id && (
                  <label className="fin-paid-toggle">
                    <input
                      type="checkbox"
                      checked={m.pagado}
                      disabled={busy === `m${m.member_id}`}
                      onChange={(e) => run(`m${m.member_id}`, () => setPayoutMemberPaid(token, slug, payout.id, m.member_id, e.target.checked))}
                    />
                    <span>{m.pagado ? t('finances.paid') : t('finances.markAsPaid')}</span>
                  </label>
                )}
              </li>
            ))}
            {musicians.length === 0 && <li className="fin-empty">{t('finances.noMusicians')}</li>}
          </ul>
        ) : (
          <div className="fin-table-wrap">
            <table className="fin-table">
              <thead>
                <tr>
                  <th>{t('finances.act')}</th>
                  <th className="num">{t('finances.amount')}</th>
                  <th className="num">{t('finances.transport')}</th>
                  <th className="num">{t('finances.band')}</th>
                  <th className="num">{t('finances.pot')}</th>
                  <th className="num">{t('finances.musicians')}</th>
                  <th className="num">{t('finances.quota')}</th>
                  <th className="num">{t('finances.surplus')}</th>
                </tr>
              </thead>
              <tbody>
                {payout.actos.map((a) => (
                  <tr key={a.id}>
                    <td>
                      {a.event_id && canManage(currentAssociation)
                        ? <Link to={`/admin/eventos/${a.event_id}/pasar-lista`} state={fromHere(location)} className="fin-link" title={t('finances.openRollCall')}>{a.nombre}</Link>
                        : <strong>{a.nombre}</strong>}
                      <span className="fin-sub">{fmt.date(a.fecha_hora)} · {t('finances.bandPercent', { pct: a.porcentaje_banda })}</span>
                      {a.avisos.map((w) => <span key={w} className="fin-warning-tag">{t(WARNING_KEYS[w])}</span>)}
                    </td>
                    <td className="num">{fmt.eur(a.importe)}</td>
                    <td className="num">{fmt.eur(a.transporte)}</td>
                    <td className="num">{fmt.eur(a.banda)}</td>
                    <td className="num">{fmt.eur(a.bote)}</td>
                    <td className="num">{a.participantes}</td>
                    <td className="num">{fmt.eur(a.cuota)}</td>
                    <td className="num">{fmt.eur(a.sobrante)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>{t('finances.total')}</td>
                  <td className="num">{fmt.eur(tt.importe)}</td>
                  <td className="num">{fmt.eur(tt.transporte)}</td>
                  <td className="num">{fmt.eur(tt.banda)}</td>
                  <td className="num">{fmt.eur(payout.actos.reduce((s, a) => s + a.bote, 0))}</td>
                  <td />
                  <td />
                  <td className="num">{fmt.eur(tt.sobrante)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <p className="fin-footnote">{t('finances.ruleExplanation')}</p>
      </section>
    </div>
  )
}
