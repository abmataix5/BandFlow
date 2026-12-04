import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconArrowLeft, IconCalendar, IconClose, IconDocument, IconPlus, IconTrash } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import {
  convertQuote, deleteQuote, downloadQuotePdf, fetchClients, fetchQuote, fetchQuoteDefaults, saveClient, saveQuote, setQuoteStatus,
} from '../../../services/contracting/contractingService'
import { useFinanceFormat } from '../Finanzas/financeFormat'
import ClientModal from './ClientModal'
import ContratacionTabs from './ContratacionTabs'
import QuoteStatus from './QuoteStatus'
import '../Finanzas/Finanzas.scss'
import './Contratacion.scss'

const EVENT_TYPES = ['calle', 'concierto', 'personalizado']
const emptyLine = () => ({ concepto: '', cantidad: 1, precio: '' })

function toForm(quote, defaults) {
  return {
    titulo: quote?.titulo ?? '',
    client_id: quote?.client_id ? String(quote.client_id) : '',
    fecha_evento: quote?.fecha_evento ?? '',
    lugar: quote?.lugar ?? '',
    tipo_evento: quote?.tipo_evento ?? 'calle',
    num_musicos: quote?.num_musicos ?? '',
    lineas: quote?.lineas?.length ? quote.lineas.map(({ concepto, cantidad, precio }) => ({ concepto, cantidad, precio })) : [emptyLine()],
    iva_pct: quote?.iva_pct ?? 0,
    valido_hasta: quote?.valido_hasta ?? '',
    condiciones: quote?.condiciones ?? defaults?.condiciones ?? '',
    notas: quote?.notas ?? '',
  }
}

/** Contratación · Crear o editar un presupuesto (y su contrato). */
export default function QuoteFormPage() {
  const { quoteId } = useParams()
  const isNew = !quoteId
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const navigate = useNavigate()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug

  const [quote, setQuote] = useState(null)
  const [defaults, setDefaults] = useState(null)
  const [form, setForm] = useState(null)
  const [clients, setClients] = useState([])
  const [clientModal, setClientModal] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!slug || !token) return
    fetchClients(token, slug).then(({ clients: list }) => setClients(list)).catch(() => {})
    if (isNew) {
      fetchQuoteDefaults(token, slug).then((d) => { setDefaults(d); setForm(toForm(null, d)) }).catch((e) => setError(e.message))
    } else {
      fetchQuote(token, slug, quoteId).then((q) => { setQuote(q); setForm(toForm(q)) }).catch((e) => setError(e.message))
    }
  }, [slug, token, quoteId, isNew])

  const totals = useMemo(() => {
    if (!form) return { subtotal: 0, total: 0 }
    const subtotal = form.lineas.reduce((sum, l) => sum + (Number(l.cantidad) || 0) * (Number(l.precio) || 0), 0)
    return { subtotal, total: subtotal * (1 + (Number(form.iva_pct) || 0) / 100) }
  }, [form])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const setLine = (index, key, value) => setForm((f) => ({ ...f, lineas: f.lineas.map((l, i) => (i === index ? { ...l, [key]: value } : l)) }))
  const locked = quote?.estado === 'aceptado' && quote?.event_id

  const run = async (label, fn) => {
    setBusy(label)
    setError('')
    setNotice('')
    try {
      await fn()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const submit = (e) => {
    e.preventDefault()
    run('save', async () => {
      const payload = {
        titulo: form.titulo.trim(),
        client_id: form.client_id ? Number(form.client_id) : null,
        fecha_evento: form.fecha_evento || null,
        lugar: form.lugar.trim() || null,
        tipo_evento: form.tipo_evento || null,
        num_musicos: form.num_musicos ? Number(form.num_musicos) : null,
        iva_pct: Number(form.iva_pct) || 0,
        valido_hasta: form.valido_hasta || null,
        condiciones: form.condiciones.trim() || null,
        notas: form.notas.trim() || null,
        ...(locked ? {} : { lineas: form.lineas.filter((l) => l.concepto.trim()).map((l) => ({ concepto: l.concepto.trim(), cantidad: Number(l.cantidad) || 0, precio: Number(l.precio) || 0 })) }),
      }
      const saved = await saveQuote(token, slug, quote?.id, payload)
      setQuote(saved)
      setForm(toForm(saved))
      setNotice(t('contracting.saved'))
      if (isNew) navigate(`/admin/contratacion/presupuestos/${saved.id}`, { replace: true })
    })
  }

  const changeStatus = (estado) => run(estado, async () => {
    const saved = await setQuoteStatus(token, slug, quote.id, estado)
    setQuote(saved)
  })

  const convert = () => run('convert', async () => {
    if (!window.confirm(t('contracting.convertConfirm'))) return
    const { quote: saved } = await convertQuote(token, slug, quote.id)
    setQuote(saved)
    setNotice(t('contracting.converted'))
  })

  const remove = () => run('delete', async () => {
    if (!window.confirm(t('contracting.deleteConfirm', { number: quote.numero }))) return
    await deleteQuote(token, slug, quote.id)
    navigate('/admin/contratacion')
  })

  if (!form) {
    return (
      <div className="fin-page ct-page">
        <ContratacionTabs />
        {error ? <div className="fin-alert fin-alert--error">{error}</div> : <div className="fin-skeleton" aria-busy="true"><div /><div /></div>}
      </div>
    )
  }

  const eventPath = quote?.evento ? (quote.evento.tipo === 'calle' ? '/admin/eventos/calle' : '/admin/eventos/conciertos-ensayos') : null

  return (
    <div className="fin-page ct-page">
      <ContratacionTabs />

      <div className="ct-head">
        <Link to="/admin/contratacion" className="ct-back"><IconArrowLeft aria-hidden /> {t('contracting.backToQuotes')}</Link>
        <div className="ct-head__title">
          <h2>{isNew ? t('contracting.newQuote') : `${t('contracting.quote')} ${quote.numero}`}</h2>
          {quote && <QuoteStatus quote={quote} />}
          {isNew && defaults && <span className="ct-muted">{t('contracting.willBeNumber', { number: defaults.numero })}</span>}
        </div>
        {quote && (
          <div className="ct-head__actions">
            <button type="button" className="fb-btn fb-btn--secondary fb-btn--sm" onClick={() => run('pdf', () => downloadQuotePdf(token, slug, quote))}><IconDocument aria-hidden /> {t('contracting.pdfQuote')}</button>
            <button type="button" className="fb-btn fb-btn--secondary fb-btn--sm" onClick={() => run('pdf', () => downloadQuotePdf(token, slug, quote, 'contrato'))}><IconDocument aria-hidden /> {t('contracting.pdfContract')}</button>
          </div>
        )}
      </div>

      {error && <div className="fin-alert fin-alert--error" role="alert">{error}</div>}
      {notice && <div className="fin-alert fin-alert--success" role="status">{notice}</div>}

      {quote && (
        <section className="ct-flow">
          {quote.evento ? (
            <p className="ct-flow__done"><IconCalendar aria-hidden /> {t('contracting.eventCreated', { date: fmt.date(quote.evento.fecha_hora.slice(0, 10)) })} <Link to={eventPath}>{t('contracting.seeEvent')}</Link></p>
          ) : (
            <>
              <span className="ct-flow__label">{t('contracting.nextStep')}</span>
              {quote.estado === 'borrador' && <button type="button" className="fb-btn fb-btn--secondary fb-btn--sm" onClick={() => changeStatus('enviado')} disabled={!!busy}>{t('contracting.markSent')}</button>}
              {quote.estado !== 'rechazado' && (
                <button type="button" className="fb-btn fb-btn--primary fb-btn--sm" onClick={convert} disabled={!!busy} title={t('contracting.convertHint')}>
                  <IconCalendar aria-hidden /> {t('contracting.acceptAndCreate')}
                </button>
              )}
              {quote.estado !== 'rechazado'
                ? <button type="button" className="fb-btn fb-btn--ghost fb-btn--sm" onClick={() => changeStatus('rechazado')} disabled={!!busy}>{t('contracting.markRejected')}</button>
                : <button type="button" className="fb-btn fb-btn--ghost fb-btn--sm" onClick={() => changeStatus('enviado')} disabled={!!busy}>{t('contracting.reopen')}</button>}
            </>
          )}
        </section>
      )}

      <form className="ct-form" onSubmit={submit}>
        <section className="fin-card">
          <h3 className="ct-section-title">{t('contracting.gig')}</h3>
          <label className="fin-field">
            <span>{t('contracting.quoteTitle')}</span>
            <input value={form.titulo} onChange={set('titulo')} required maxLength={255} placeholder={t('contracting.quoteTitlePlaceholder')} />
          </label>
          <div className="fin-field-row">
            <label className="fin-field">
              <span>{t('contracting.client')}</span>
              <div className="ct-client-pick">
                <select value={form.client_id} onChange={set('client_id')}>
                  <option value="">—</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
                <button type="button" className="fb-btn fb-btn--ghost fb-btn--sm" onClick={() => setClientModal(true)}><IconPlus aria-hidden /> {t('contracting.newClientShort')}</button>
              </div>
            </label>
            <label className="fin-field">
              <span>{t('contracting.eventType')}</span>
              <select value={form.tipo_evento} onChange={set('tipo_evento')}>
                {EVENT_TYPES.map((tp) => <option key={tp} value={tp}>{t(`contracting.eventTypes.${tp}`)}</option>)}
              </select>
            </label>
          </div>
          <div className="fin-field-row ct-row-3">
            <label className="fin-field">
              <span>{t('contracting.eventDate')}</span>
              <input type="datetime-local" value={form.fecha_evento} onChange={set('fecha_evento')} step={300} />
            </label>
            <label className="fin-field">
              <span>{t('contracting.place')}</span>
              <input value={form.lugar} onChange={set('lugar')} maxLength={255} />
            </label>
            <label className="fin-field">
              <span>{t('contracting.musicians')}</span>
              <input type="number" min="1" value={form.num_musicos} onChange={set('num_musicos')} />
            </label>
          </div>
        </section>

        <section className="fin-card">
          <h3 className="ct-section-title">{t('contracting.lines')}</h3>
          {locked && <p className="ct-muted">{t('contracting.linesLocked')}</p>}
          <div className="ct-lines">
            <div className="ct-line ct-line--head" aria-hidden>
              <span>{t('contracting.concept')}</span><span>{t('contracting.qty')}</span><span>{t('contracting.price')}</span><span className="num">{t('contracting.amount')}</span><span />
            </div>
            {form.lineas.map((line, index) => (
              <div className="ct-line" key={index}>
                <input value={line.concepto} onChange={(e) => setLine(index, 'concepto', e.target.value)} placeholder={t('contracting.conceptPlaceholder')} disabled={locked} aria-label={t('contracting.concept')} maxLength={255} />
                <input type="number" min="0" step="0.5" value={line.cantidad} onChange={(e) => setLine(index, 'cantidad', e.target.value)} disabled={locked} aria-label={t('contracting.qty')} />
                <input type="number" min="0" step="0.01" value={line.precio} onChange={(e) => setLine(index, 'precio', e.target.value)} disabled={locked} aria-label={t('contracting.price')} inputMode="decimal" />
                <strong className="num">{fmt.eur((Number(line.cantidad) || 0) * (Number(line.precio) || 0))}</strong>
                <button type="button" className="fin-icon-btn" onClick={() => setForm((f) => ({ ...f, lineas: f.lineas.filter((_, i) => i !== index) }))} disabled={locked || form.lineas.length === 1} aria-label={t('common.remove')}><IconClose /></button>
              </div>
            ))}
          </div>
          {!locked && <button type="button" className="fb-btn fb-btn--ghost fb-btn--sm" onClick={() => setForm((f) => ({ ...f, lineas: [...f.lineas, emptyLine()] }))}><IconPlus aria-hidden /> {t('contracting.addLine')}</button>}

          <div className="ct-totals">
            <label className="ct-vat">
              <span>{t('contracting.vat')}</span>
              <input type="number" min="0" max="100" step="0.5" value={form.iva_pct} onChange={set('iva_pct')} disabled={locked} />
              <span>%</span>
            </label>
            <dl>
              {Number(form.iva_pct) > 0 && (
                <>
                  <div><dt>{t('contracting.subtotal')}</dt><dd>{fmt.eur(totals.subtotal)}</dd></div>
                  <div><dt>{t('contracting.vatAmount')}</dt><dd>{fmt.eur(totals.total - totals.subtotal)}</dd></div>
                </>
              )}
              <div className="ct-totals__grand"><dt>{t('contracting.total')}</dt><dd>{fmt.eur(totals.total)}</dd></div>
            </dl>
          </div>
        </section>

        <section className="fin-card">
          <h3 className="ct-section-title">{t('contracting.conditions')}</h3>
          <label className="fin-field">
            <span>{t('contracting.conditionsHint')}</span>
            <textarea value={form.condiciones} onChange={set('condiciones')} rows={6} maxLength={10000} />
          </label>
          <div className="fin-field-row">
            <label className="fin-field">
              <span>{t('contracting.validUntil')}</span>
              <input type="date" value={form.valido_hasta} onChange={set('valido_hasta')} />
            </label>
            <label className="fin-field">
              <span>{t('contracting.internalNotes')} <small>({t('contracting.notPrinted')})</small></span>
              <input value={form.notas} onChange={set('notas')} maxLength={5000} />
            </label>
          </div>
        </section>

        <div className="ct-form-actions">
          {quote && <button type="button" className="fb-btn fb-btn--ghost ct-delete" onClick={remove} disabled={!!busy}><IconTrash aria-hidden /> {t('contracting.delete')}</button>}
          <button type="submit" className="fb-btn fb-btn--primary" disabled={!!busy || !form.titulo.trim()}>{busy === 'save' ? t('common.saving') : isNew ? t('contracting.createQuote') : t('common.save')}</button>
        </div>
      </form>

      {clientModal && (
        <ClientModal
          onClose={() => setClientModal(false)}
          onSave={async (payload) => {
            const created = await saveClient(token, slug, null, payload)
            setClients((list) => [...list, created].sort((a, b) => a.nombre.localeCompare(b.nombre)))
            setForm((f) => ({ ...f, client_id: String(created.id) }))
          }}
        />
      )}
    </div>
  )
}
