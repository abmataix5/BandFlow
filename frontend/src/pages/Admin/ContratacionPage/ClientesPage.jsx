import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconClose, IconEdit, IconPlus, IconTrash } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useFlashMessage } from '../../../hooks/useFlashMessage'
import { useQuery } from '../../../hooks/useQuery'
import { deleteClient, fetchClient, fetchClients, saveClient } from '../../../services/contracting/contractingService'
import { useFinanceFormat } from '../Finanzas/financeFormat'
import ClientModal from './ClientModal'
import ContratacionTabs from './ContratacionTabs'
import QuoteStatus from './QuoteStatus'
import '../Finanzas/Finanzas.scss'
import './Contratacion.scss'

/** Historial de un cliente: qué se le ha presupuestado y cuánto ha aceptado. */
function ClientHistory({ token, slug, client, onClose }) {
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const query = useQuery(JSON.stringify(['client', slug, client.id]), (signal) => fetchClient(token, slug, client.id, { signal }), null)
  const data = query.data

  return (
    <div className="fin-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="history-title">
      <div className="fin-modal ct-history" onClick={(e) => e.stopPropagation()}>
        <header className="fin-modal-header">
          <h2 id="history-title">{client.nombre}</h2>
          <button type="button" className="fin-modal-close" onClick={onClose} aria-label={t('common.close')}><IconClose /></button>
        </header>
        <div className="fin-modal-body">
          {!data ? <div className="fin-skeleton"><div /></div> : (
            <>
              <p className="ct-muted">{[t(`contracting.clientTypes.${data.tipo}`), data.contacto, data.telefono, data.email].filter(Boolean).join(' · ')}</p>
              <div className="ct-history__kpis">
                <div><span>{t('contracting.acceptedTotal')}</span><strong>{fmt.eur(data.total_aceptado)}</strong></div>
                <div><span>{t('contracting.lastAccepted')}</span><strong>{data.ultimo_importe === null ? '—' : fmt.eur(data.ultimo_importe)}</strong>{data.ultimo_acto && <small>{fmt.date(data.ultimo_acto)}</small>}</div>
              </div>
              {data.presupuestos.length === 0 ? <p className="ct-muted">{t('contracting.noQuotesForClient')}</p> : (
                <ul className="ct-history__list">
                  {data.presupuestos.map((q) => (
                    <li key={q.id}>
                      <Link to={`/admin/contratacion/presupuestos/${q.id}`}>
                        <span><strong>{q.numero}</strong> {q.titulo}<small>{q.fecha_evento ? fmt.date(q.fecha_evento.slice(0, 10)) : '—'}</small></span>
                        <span className="ct-history__right"><strong>{fmt.eur(q.total)}</strong><QuoteStatus quote={q} /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link className="fb-btn fb-btn--primary ct-history__new" to="/admin/contratacion/presupuestos/nuevo"><IconPlus aria-hidden /> {t('contracting.newQuote')}</Link>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/** Contratación · Clientes (comisiones de fiestas, ayuntamientos…). */
export default function ClientesPage() {
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const [editing, setEditing] = useState(null) // null | 'new' | client
  const [history, setHistory] = useState(null)
  const [successMsg, flash] = useFlashMessage()
  const [error, setError] = useState('')

  const query = useQuery(slug && token ? JSON.stringify(['clients', slug]) : null, (signal) => fetchClients(token, slug, { signal }), null)
  const clients = query.data?.clients

  const remove = async (client) => {
    if (!window.confirm(t('contracting.deleteClientConfirm', { name: client.nombre }))) return
    try {
      await deleteClient(token, slug, client.id)
      flash(t('contracting.clientDeleted'))
      query.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="fin-page ct-page">
      <ContratacionTabs />
      <div className="fin-toolbar">
        <p className="ct-muted">{t('contracting.clientsIntro')}</p>
        <div className="fin-head-actions">
          <button type="button" className="fb-btn fb-btn--primary" onClick={() => setEditing('new')}><IconPlus aria-hidden />{t('contracting.newClient')}</button>
        </div>
      </div>

      {(query.error || error) && <div className="fin-alert fin-alert--error">{query.error || error}</div>}
      {successMsg && <div className="fin-alert fin-alert--success" role="status">{successMsg}</div>}

      {!clients ? <div className="fin-skeleton" aria-busy="true"><div /><div /></div> : clients.length === 0 ? (
        <section className="fin-card">
          <div className="fin-empty-state fin-empty-state--inline">
            <h2>{t('contracting.emptyClientsTitle')}</h2>
            <p>{t('contracting.emptyClientsDesc')}</p>
          </div>
        </section>
      ) : (
        <section className="fin-card">
          <div className="fin-table-wrap">
            <table className="fin-table">
              <thead>
                <tr>
                  <th>{t('contracting.clientName')}</th>
                  <th>{t('contracting.contact')}</th>
                  <th className="num">{t('contracting.quotesShort')}</th>
                  <th className="num">{t('contracting.acceptedTotal')}</th>
                  <th aria-label={t('finances.actions')} />
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id} className="ct-row" onClick={() => setHistory(c)}>
                    <td><strong>{c.nombre}</strong><span className="fin-sub">{t(`contracting.clientTypes.${c.tipo}`)}</span></td>
                    <td>{c.contacto ?? '—'}<span className="fin-sub">{[c.telefono, c.email].filter(Boolean).join(' · ')}</span></td>
                    <td className="num">{c.num_aceptados}/{c.num_presupuestos}</td>
                    <td className="num fin-strong">{fmt.eur(c.total_aceptado)}</td>
                    <td className="num fin-row-actions" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="fin-icon-btn" onClick={() => setEditing(c)} aria-label={t('contracting.editClient')} title={t('contracting.editClient')}><IconEdit /></button>
                      <button type="button" className="fin-icon-btn fin-danger" onClick={() => remove(c)} aria-label={t('contracting.deleteClient')} title={t('contracting.deleteClient')}><IconTrash /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {editing && (
        <ClientModal
          client={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={async (payload) => {
            await saveClient(token, slug, editing === 'new' ? null : editing, payload)
            flash(t('contracting.clientSaved'))
            query.reload()
          }}
        />
      )}
      {history && <ClientHistory token={token} slug={slug} client={history} onClose={() => setHistory(null)} />}
    </div>
  )
}
