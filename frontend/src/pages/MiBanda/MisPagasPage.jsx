import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconCash, IconCheckCircle, IconDownload, IconPulse } from '../../components/icons'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import { fromHere } from '../../hooks/useBackNavigation'
import { useQuery } from '../../hooks/useQuery'
import { downloadMyPayoutPdf, fetchMyPayouts } from '../../services/myband/myBandService'
import { useMbFormat } from './format'

/** Estado de una paga desde el punto de vista del músico. */
function payoutStatus(payout, t) {
  if (payout.recibido) return ['is-ok', t('myBand.payoutReceived')]
  if (payout.provisional) return ['is-draft', t('myBand.payoutDraft')]
  return ['is-pending', t('myBand.payoutPending')]
}

/** Área del músico · Mis pagas. */
export default function MisPagasPage() {
  const { t, i18n } = useTranslation()
  const fmt = useMbFormat(i18n, t)
  const location = useLocation()
  const { token } = useAuth()
  const { currentAssociation } = useAssociation()
  const slug = currentAssociation?.slug
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')

  const query = useQuery(slug && token ? `my-payouts:${slug}` : null, (signal) => fetchMyPayouts(token, slug, { signal }), null)

  if (query.error) return <div className="mb-error-box">{query.error}</div>
  if (!query.data) return <div className="mb-skeleton"><div /><div /><div /></div>

  const { pagas, pendiente_liquidar: unsettled, totales, porcentaje_cobro: percent } = query.data
  // Ejemplo con la cuota de un acto de 90 € por músico, para entender el %.
  const example = (90 * percent) / 100

  const download = async (payout) => {
    setBusy(payout.id)
    setError('')
    try {
      await downloadMyPayoutPdf(token, slug, payout)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mb-page">
      <div className="mb-page-head">
        <h2 className="mb-sr-only">{t('myBand.nav.payouts')}</h2>
      </div>

      <section className="mb-money">
        <article className="mb-money-card is-ok">
          <span><IconCheckCircle aria-hidden />{t('myBand.received')}</span>
          <strong>{fmt.eur(totales.recibido)}</strong>
          <small>{t('myBand.receivedHint')}</small>
        </article>
        <article className={`mb-money-card ${totales.por_recibir > 0 ? 'is-pending' : ''}`}>
          <span><IconCash aria-hidden />{t('myBand.toReceive')}</span>
          <strong>{fmt.eur(totales.por_recibir)}</strong>
          <small>{t('myBand.toReceiveHint')}</small>
        </article>
        <article className="mb-money-card">
          <span><IconPulse aria-hidden />{t('myBand.estimatedUnsettled')}</span>
          <strong>{fmt.eur(totales.estimado_sin_paga)}</strong>
          <small>{t('myBand.estimatedHint')}</small>
        </article>
      </section>

      <section className="mb-card mb-explainer">
        <h2 className="mb-card-title">{t('myBand.yourPercent', { pct: percent })}</h2>
        <p className="mb-muted">{t('myBand.percentExplanation', { pct: percent, example: fmt.eur(example) })}</p>
      </section>

      {error && <div className="mb-error-box">{error}</div>}

      <section>
        <h2 className="mb-section-title">{t('myBand.payoutsTitle')}</h2>
        {pagas.length === 0 ? (
          <section className="mb-card mb-empty">
            <span className="mb-card-icon" aria-hidden><IconCash /></span>
            <p>{t('myBand.noPayouts')}</p>
          </section>
        ) : (
          <div className="mb-list">
            {pagas.map((payout) => {
              const [cls, label] = payoutStatus(payout, t)
              return (
                <details key={payout.id} className={`mb-payout ${cls}`}>
                  <summary>
                    <span className="mb-payout-main">
                      <span className="mb-payout-status">{label}</span>
                      <strong>{payout.nombre}</strong>
                      <span className="mb-muted">
                        {t('myBand.actsCount', { count: payout.num_actos })}
                        {payout.recibido && payout.recibido_at && ` · ${t('myBand.receivedOn', { date: fmt.date(payout.recibido_at) })}`}
                      </span>
                    </span>
                    <strong className="mb-payout-total">{fmt.eur(payout.total)}</strong>
                  </summary>
                  {payout.provisional && !payout.recibido && <p className="mb-hint mb-payout-note">{t('myBand.draftNote')}</p>}
                  <ul className="mb-payout-acts">
                    {payout.actos.map((a) => (
                      <li key={`${a.evento}-${a.fecha_hora}`}>
                        <span>
                          <strong>{a.evento}</strong>
                          <span className="mb-muted">
                            {fmt.date(a.fecha_hora)} ·{' '}
                            {a.participa
                              ? t('myBand.quotaLine', { quota: fmt.eur(a.cuota), pct: a.porcentaje })
                              : t('myBand.driverOnly')}
                            {a.coche > 0 && ` · ${t('myBand.includesCar', { amount: fmt.eur(a.coche) })}`}
                          </span>
                        </span>
                        <strong>{fmt.eur(a.total)}</strong>
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="fb-btn fb-btn--secondary fb-btn--sm" disabled={busy === payout.id} onClick={() => download(payout)}>
                    <IconDownload aria-hidden />{busy === payout.id ? t('finances.generatingPdf') : t('myBand.downloadMySheet')}
                  </button>
                </details>
              )
            })}
          </div>
        )}
      </section>

      {unsettled.length > 0 && (
        <section>
          <h2 className="mb-section-title">{t('myBand.unsettledTitle')}</h2>
          <p className="mb-muted">{t('myBand.unsettledDesc')}</p>
          <ul className="mb-card mb-unsettled">
            {unsettled.map((a) => (
              <li key={a.id}>
                <Link to={`/mi-banda/actos/${a.id}`} state={fromHere(location)}>
                  <strong>{a.nombre}</strong>
                  <span className="mb-muted">{fmt.date(a.fecha_hora)} · {a.cobrado ? t('myBand.bandCollected') : t('myBand.bandNotCollected')}</span>
                </Link>
                <strong>≈ {fmt.eur(a.estimado)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
