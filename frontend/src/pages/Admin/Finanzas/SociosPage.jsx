import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconBank, IconEdit, IconPlus, IconTrash } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useDebounce } from '../../../hooks/useDebounce'
import { useFlashMessage } from '../../../hooks/useFlashMessage'
import { useQuery } from '../../../hooks/useQuery'
import { useUrlState } from '../../../hooks/useUrlState'
import { deleteSocio, fetchSocios, saveSepaSettings, saveSocio } from '../../../services/finances/duesService'
import FinanzasTabs from './FinanzasTabs'
import SepaSettingsModal from './SepaSettingsModal'
import SocioModal from './SocioModal'
import { formatIban } from './sepa'
import { useFinanceFormat } from './financeFormat'
import './Finanzas.scss'
import './Dues.scss'

/** Tesorería · Socios y cuotas. */
export default function SociosPage() {
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const [url, updateUrl] = useUrlState({ estado: 'activo', q: '' })
  const q = useDebounce(url.q, 250)
  const [editing, setEditing] = useState(null)
  const [sepaOpen, setSepaOpen] = useState(false)
  const [successMsg, flash] = useFlashMessage()
  const [error, setError] = useState('')

  const query = useQuery(
    slug && token ? JSON.stringify(['socios', slug, url.estado, q]) : null,
    (signal) => fetchSocios(token, slug, { estado: url.estado, q }, { signal }),
    null,
  )
  const data = query.data

  const remove = async (socio) => {
    if (!window.confirm(t('dues.deleteConfirm', { name: socio.nombre_completo }))) return
    try {
      await deleteSocio(token, slug, socio.id)
      flash(t('dues.socioDeleted'))
      query.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="fin-page">
      <FinanzasTabs />

      <div className="fin-toolbar">
        <div className="fin-filters">
          <div className="fin-segmented" role="group" aria-label={t('dues.status')}>
            {['activo', 'baja', 'todos'].map((e) => (
              <button key={e} type="button" className={url.estado === e ? 'is-active' : ''} aria-pressed={url.estado === e} onClick={() => updateUrl({ estado: e })}>
                {t(`dues.filters.${e}`)}
              </button>
            ))}
          </div>
          <input className="dues-search" type="search" value={url.q} onChange={(e) => updateUrl({ q: e.target.value })} placeholder={t('dues.search')} aria-label={t('dues.search')} />
        </div>
        <div className="fin-head-actions">
          <button type="button" className="fb-btn fb-btn--secondary" onClick={() => setSepaOpen(true)}><IconBank aria-hidden />{t('dues.sepaButton')}</button>
          <button type="button" className="fb-btn fb-btn--primary" onClick={() => setEditing('new')}><IconPlus aria-hidden />{t('dues.newSocio')}</button>
        </div>
      </div>

      {(query.error || error) && <div className="fin-alert fin-alert--error">{query.error || error}</div>}
      {successMsg && <div className="fin-alert fin-alert--success" role="status">{successMsg}</div>}

      {!data ? <div className="fin-skeleton" aria-busy="true"><div /><div /><div /></div> : (
        <>
          {!data.sepa.configurado && (
            <div className="fin-alert dues-warning">
              {t('dues.sepaMissing')} <button type="button" className="dues-link" onClick={() => setSepaOpen(true)}>{t('dues.sepaConfigureNow')}</button>
            </div>
          )}

          <section className="fin-kpis fin-kpis--3">
            <article className="fin-kpi">
              <span className="fin-kpi-label">{t('dues.activeSocios')}</span>
              <strong className="fin-kpi-value">{data.resumen.activos}</strong>
              <span className="fin-kpi-sub">{t('dues.leftCount', { count: data.resumen.bajas })}</span>
            </article>
            <article className="fin-kpi fin-kpi--success">
              <span className="fin-kpi-label">{t('dues.yearlyDues')}</span>
              <strong className="fin-kpi-value">{fmt.eur(data.resumen.cuota_anual)}</strong>
              <span className="fin-kpi-sub">{t('dues.yearlyDuesHint')}</span>
            </article>
            <article className={`fin-kpi ${data.resumen.sin_iban_valido > 0 ? 'fin-kpi--danger' : ''}`}>
              <span className="fin-kpi-label">{t('dues.directDebit')}</span>
              <strong className="fin-kpi-value">{data.resumen.domiciliados}</strong>
              <span className="fin-kpi-sub">{data.resumen.sin_iban_valido > 0 ? t('dues.withoutIban', { count: data.resumen.sin_iban_valido }) : t('dues.allIbansOk')}</span>
            </article>
          </section>

          <section className="fin-card">
            {data.socios.length === 0 ? (
              <div className="fin-empty-state fin-empty-state--inline">
                <h2>{q ? t('dues.noResults') : t('dues.emptyTitle')}</h2>
                <p>{t('dues.emptyDesc')}</p>
              </div>
            ) : (
              <div className="fin-table-wrap">
                <table className="fin-table">
                  <thead>
                    <tr>
                      <th className="num">Nº</th>
                      <th>{t('dues.socio')}</th>
                      <th>{t('dues.fee')}</th>
                      <th>{t('dues.payment')}</th>
                      <th aria-label={t('finances.actions')} />
                    </tr>
                  </thead>
                  <tbody>
                    {data.socios.map((s) => (
                      <tr key={s.id} className={s.estado === 'baja' ? 'dues-row--left' : ''}>
                        <td className="num fin-sub">{s.numero_socio}</td>
                        <td><strong>{s.nombre_completo}</strong><span className="fin-sub">{[s.dni, s.telefono, s.email].filter(Boolean).join(' · ')}</span></td>
                        <td className="fin-nowrap"><strong>{fmt.eur(s.cuota)}</strong><span className="fin-sub">{t(`dues.periods.${s.periodicidad}`)}</span></td>
                        <td>
                          {t(`dues.methods.${s.forma_pago}`)}
                          {s.forma_pago === 'domiciliacion' && (
                            s.iban_valido ? <span className="fin-sub dues-mono">{formatIban(s.iban).slice(0, 4)} •••• {s.iban.slice(-4)}</span>
                              : <span className="fin-sub dues-bad">{s.iban ? t('dues.ibanInvalidShort') : t('dues.noIban')}</span>
                          )}
                        </td>
                        <td className="num fin-row-actions">
                          <button type="button" className="fin-icon-btn" onClick={() => setEditing(s)} aria-label={t('dues.edit')} title={t('dues.edit')}><IconEdit /></button>
                          <button type="button" className="fin-icon-btn fin-danger" onClick={() => remove(s)} aria-label={t('dues.delete')} title={t('dues.delete')}><IconTrash /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="dues-help">{t('dues.goToRemesas')} <Link to="/admin/finanzas/remesas">{t('dues.tabRemesas')}</Link></p>
        </>
      )}

      {editing && (
        <SocioModal
          socio={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={async (payload) => {
            await saveSocio(token, slug, editing === 'new' ? null : editing, payload)
            flash(t('dues.socioSaved'))
            query.reload()
          }}
        />
      )}
      {sepaOpen && data && (
        <SepaSettingsModal sepa={data.sepa} onClose={() => setSepaOpen(false)}
          onSave={async (payload) => { await saveSepaSettings(token, slug, payload); flash(t('dues.sepaSaved')); query.reload() }} />
      )}
    </div>
  )
}
