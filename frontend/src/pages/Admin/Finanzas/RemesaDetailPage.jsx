import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconArrowLeft, IconCheckCircle, IconDownload, IconTrash } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useQuery } from '../../../hooks/useQuery'
import { collectRemesa, deleteRemesa, downloadRemesaXml, fetchRemesa, updateReceipt } from '../../../services/finances/duesService'
import FinanzasTabs from './FinanzasTabs'
import { useFinanceFormat } from './financeFormat'
import './Finanzas.scss'
import './Dues.scss'

/** Tesorería · Detalle de una remesa: fichero para el banco, cobro y devoluciones. */
export default function RemesaDetailPage() {
  const { remesaId } = useParams()
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const navigate = useNavigate()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const [override, setOverride] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const query = useQuery(slug && token ? JSON.stringify(['remesa', slug, remesaId]) : null, (signal) => fetchRemesa(token, slug, remesaId, { signal }), null)
  const remesa = override ?? query.data

  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const toggleReturned = (receipt) => run(async () => {
    const returned = receipt.estado !== 'devuelto'
    const motivo = returned ? window.prompt(t('dues.returnReasonPrompt')) : null
    if (returned && motivo === null) return
    setOverride(await updateReceipt(token, slug, remesa.id, receipt.id, { estado: returned ? 'devuelto' : 'cobrado', motivo: motivo || null }))
  })

  if (!remesa) {
    return (
      <div className="fin-page">
        <FinanzasTabs />
        {query.error ? <div className="fin-alert fin-alert--error">{query.error}</div> : <div className="fin-skeleton"><div /><div /></div>}
      </div>
    )
  }

  const collected = remesa.estado === 'cobrada'

  return (
    <div className="fin-page">
      <FinanzasTabs />
      <Link to="/admin/finanzas/remesas" className="dues-back"><IconArrowLeft aria-hidden /> {t('dues.tabRemesas')}</Link>

      <section className="fin-card dues-remesa-head">
        <div>
          <h2>{remesa.concepto}</h2>
          <p className="dues-help">
            {t('dues.collectionOn', { date: fmt.date(remesa.fecha_cobro) })} · {t('dues.receiptsCount', { count: remesa.num_recibos })} · <strong>{fmt.eur(remesa.total)}</strong>
          </p>
        </div>
        <span className={`dues-status dues-status--${remesa.estado}`}>{t(`dues.remesaStatus.${remesa.estado}`)}</span>
      </section>

      {error && <div className="fin-alert fin-alert--error">{error}</div>}

      <ol className="dues-steps">
        <li className="is-done">
          <strong>{t('dues.step1')}</strong>
          <button type="button" className="fb-btn fb-btn--primary fb-btn--sm" onClick={() => run(() => downloadRemesaXml(token, slug, remesa))} disabled={busy}>
            <IconDownload aria-hidden /> {t('dues.downloadXml')}
          </button>
        </li>
        <li className={collected ? 'is-done' : ''}>
          <strong>{t('dues.step2')}</strong>
          <span className="dues-help">{t('dues.step2Hint')}</span>
        </li>
        <li className={collected ? 'is-done' : ''}>
          <strong>{t('dues.step3')}</strong>
          {collected ? (
            <span className="dues-ok"><IconCheckCircle aria-hidden /> {t('dues.collectedInTreasury', { amount: fmt.eur(remesa.cobrado) })}</span>
          ) : (
            <button type="button" className="fb-btn fb-btn--secondary fb-btn--sm" disabled={busy}
              onClick={() => run(async () => { if (window.confirm(t('dues.collectConfirm'))) setOverride(await collectRemesa(token, slug, remesa.id)) })}>
              {t('dues.markCollected')}
            </button>
          )}
        </li>
      </ol>

      <section className="fin-card">
        <div className="fin-table-wrap">
          <table className="fin-table">
            <thead>
              <tr>
                <th>{t('dues.socio')}</th>
                <th>IBAN</th>
                <th>{t('dues.sequence')}</th>
                <th className="num">{t('finances.amount')}</th>
                <th>{t('dues.status')}</th>
                {collected && <th aria-label={t('finances.actions')} />}
              </tr>
            </thead>
            <tbody>
              {remesa.recibos.map((r) => (
                <tr key={r.id} className={r.estado === 'devuelto' ? 'dues-row--left' : ''}>
                  <td><strong>{r.nombre}</strong>{r.motivo_devolucion && <span className="fin-sub dues-bad">{r.motivo_devolucion}</span>}</td>
                  <td className="dues-mono">{r.iban}</td>
                  <td><span className="fin-sub" title={t(`dues.sequences.${r.secuencia}`)}>{r.secuencia}</span></td>
                  <td className="num">{fmt.eur(r.importe)}</td>
                  <td><span className={`dues-status dues-status--${r.estado}`}>{t(`dues.receiptStatus.${r.estado}`)}</span></td>
                  {collected && (
                    <td className="num">
                      <button type="button" className="fb-btn fb-btn--ghost fb-btn--sm" onClick={() => toggleReturned(r)} disabled={busy}>
                        {r.estado === 'devuelto' ? t('dues.undoReturn') : t('dues.markReturned')}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {!collected && (
        <button type="button" className="fb-btn fb-btn--ghost dues-delete" disabled={busy}
          onClick={() => run(async () => { if (window.confirm(t('dues.deleteRemesaConfirm'))) { await deleteRemesa(token, slug, remesa.id); navigate('/admin/finanzas/remesas') } })}>
          <IconTrash aria-hidden /> {t('dues.deleteRemesa')}
        </button>
      )}
    </div>
  )
}
