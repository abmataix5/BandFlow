import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconArrowLeft, IconCheck } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useBackNavigation } from '../../../hooks/useBackNavigation'
import { useQuery } from '../../../hooks/useQuery'
import {
  createPayout,
  fetchPayout,
  fetchPayoutAvailableEvents,
  updatePayout,
} from '../../../services/finances/financeService'
import { useFinanceFormat, WARNING_KEYS } from './financeFormat'
import './Finanzas.scss'

/** Crear una paga (o cambiar sus actos mientras es un borrador). */
export default function PagaFormPage() {
  const { payoutId } = useParams()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug

  const payoutQuery = useQuery(
    payoutId && slug && token ? JSON.stringify(['payout', slug, payoutId]) : null,
    (signal) => fetchPayout(token, slug, payoutId, { signal }),
    null,
  )

  // Al editar, el formulario se monta con la paga ya cargada y parte de sus datos.
  if (payoutId && !payoutQuery.data) {
    return (
      <div className="fin-page">
        {payoutQuery.error
          ? <div className="fin-alert fin-alert--error">{payoutQuery.error}</div>
          : <div className="fin-skeleton" aria-busy="true">{[1, 2, 3].map((i) => <div key={i} />)}</div>}
      </div>
    )
  }

  return <PayoutForm key={payoutId ?? 'new'} payoutId={payoutId} existing={payoutQuery.data} slug={slug} token={token} />
}

function PayoutForm({ payoutId, existing, slug, token }) {
  const isEdit = Boolean(payoutId)
  const { t, i18n } = useTranslation()
  const fmt = useFinanceFormat(i18n)
  const navigate = useNavigate()
  const goBack = useBackNavigation(isEdit ? `/admin/finanzas/pagas/${payoutId}` : '/admin/finanzas/pagas')

  const [nombre, setNombre] = useState(existing?.nombre ?? '')
  const [notas, setNotas] = useState(existing?.notas ?? '')
  const [selected, setSelected] = useState(() => new Set((existing?.actos ?? []).map((a) => a.event_id).filter(Boolean)))
  const [onlyCollected, setOnlyCollected] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const eventsQuery = useQuery(
    slug && token ? JSON.stringify(['available', slug, payoutId]) : null,
    (signal) => fetchPayoutAvailableEvents(token, slug, { payoutId }, { signal }),
    null,
  )
  const events = useMemo(
    () => (eventsQuery.data ?? []).filter((e) => e.importe > 0 && (!onlyCollected || e.cobrado || selected.has(e.id))),
    [eventsQuery.data, onlyCollected, selected],
  )
  const withoutAmount = (eventsQuery.data ?? []).filter((e) => !(e.importe > 0)).length

  const months = useMemo(() => {
    const groups = new Map()
    for (const e of events) {
      const key = e.fecha_hora.slice(0, 7)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(e)
    }
    return [...groups.entries()]
  }, [events])

  const chosen = (eventsQuery.data ?? []).filter((e) => selected.has(e.id))
  const totals = chosen.reduce(
    (acc, e) => ({
      importe: acc.importe + e.importe,
      musicos: acc.musicos + e.musicos,
      banda: acc.banda + e.beneficio_banda,
      sinCobrar: acc.sinCobrar + (e.cobrado ? 0 : 1),
    }),
    { importe: 0, musicos: 0, banda: 0, sinCobrar: 0 },
  )

  const toggle = (ids, on) => {
    setSelected((current) => {
      const next = new Set(current)
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)))
      return next
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!nombre.trim() || selected.size === 0) return
    setSaving(true)
    setError('')
    try {
      const payload = { nombre: nombre.trim(), notas: notas.trim() || null, event_ids: [...selected] }
      const payout = isEdit
        ? await updatePayout(token, slug, payoutId, payload)
        : await createPayout(token, slug, payload)
      // Se sustituye el formulario por la paga: volver atrás no reabre el formulario.
      navigate(`/admin/finanzas/pagas/${payout.id}`, { replace: true, state: { from: '/admin/finanzas/pagas' } })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  const loading = eventsQuery.data === null

  return (
    <form className="fin-page" onSubmit={handleSubmit}>
      <header className="fin-detail-header">
        <button type="button" className="fin-back" onClick={goBack}>
          <IconArrowLeft aria-hidden />
          {t('finances.backToPayouts')}
        </button>
        <h1>{isEdit ? t('finances.editPayout') : t('finances.newPayout')}</h1>
      </header>

      {(error || eventsQuery.error) && (
        <div className="fin-alert fin-alert--error">{error || eventsQuery.error}</div>
      )}

      <section className="fin-card fin-form-card">
        <label className="fin-field">
          <span>{t('finances.payoutName')}</span>
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder={t('finances.payoutNamePlaceholder')}
            maxLength={120}
            required
            autoFocus={!isEdit}
          />
        </label>
        <label className="fin-field">
          <span>{t('finances.notes')} <small>({t('common.optional')})</small></span>
          <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={2} maxLength={2000} />
        </label>
      </section>

      <section className="fin-card">
        <div className="fin-card-head">
          <h2 className="fin-card-title">{t('finances.chooseActs')}</h2>
          <label className="fin-switch">
            <input type="checkbox" checked={onlyCollected} onChange={(e) => setOnlyCollected(e.target.checked)} />
            <span>{t('finances.onlyCollected')}</span>
          </label>
        </div>

        {loading ? (
          <div className="fin-skeleton" aria-busy="true">{[1, 2, 3].map((i) => <div key={i} />)}</div>
        ) : months.length === 0 ? (
          <p className="fin-empty">{t('finances.noAvailableActs')}</p>
        ) : (
          <div className="fin-pick">
            {months.map(([month, list]) => {
              const ids = list.map((e) => e.id)
              const allOn = ids.every((id) => selected.has(id))
              return (
                <fieldset key={month} className="fin-pick-month">
                  <legend>
                    <span className="fin-capitalize">{fmt.month(month)}</span>
                    <button type="button" className="fin-link-btn" onClick={() => toggle(ids, !allOn)}>
                      {allOn ? t('finances.unselectAll') : t('finances.selectAll')}
                    </button>
                  </legend>
                  {list.map((e) => (
                    <label key={e.id} className={`fin-pick-row ${selected.has(e.id) ? 'is-selected' : ''}`}>
                      <input type="checkbox" checked={selected.has(e.id)} onChange={(ev) => toggle([e.id], ev.target.checked)} />
                      <span className="fin-pick-check" aria-hidden><IconCheck /></span>
                      <span className="fin-pick-main">
                        <strong>{e.nombre}</strong>
                        <span className="fin-sub">
                          {fmt.date(e.fecha_hora)} · {t('finances.musiciansCount', { count: e.participantes })}
                        </span>
                        <span className="fin-pick-tags">
                          <span className={`fb-badge ${e.cobrado ? 'fb-badge--success' : 'fb-badge--warning'}`}>
                            {e.cobrado ? t('finances.status.cobrado') : t('finances.status.pendiente')}
                          </span>
                          {e.avisos.filter((a) => a !== 'no_cobrado').map((a) => (
                            <span key={a} className="fin-warning-tag">{t(WARNING_KEYS[a])}</span>
                          ))}
                        </span>
                      </span>
                      <span className="fin-pick-figures">
                        <strong>{fmt.eur(e.importe)}</strong>
                        <span className="fin-sub">{t('finances.toMusiciansShort', { amount: fmt.eur(e.musicos) })}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              )
            })}
          </div>
        )}
        {withoutAmount > 0 && <p className="fin-footnote">{t('finances.hiddenWithoutAmount', { count: withoutAmount })}</p>}
      </section>

      <div className="fin-sticky-bar">
        <dl>
          <div><dt>{t('finances.acts')}</dt><dd>{selected.size}</dd></div>
          <div><dt>{t('finances.invoiced')}</dt><dd>{fmt.eur(totals.importe)}</dd></div>
          <div><dt>{t('finances.toMusicians')}</dt><dd className="fin-text-accent">{fmt.eur(totals.musicos)}</dd></div>
          <div><dt>{t('finances.bandProfit')}</dt><dd>{fmt.eur(totals.banda)}</dd></div>
        </dl>
        {totals.sinCobrar > 0 && <span className="fin-warning-tag">{t('finances.selectedNotCollected', { count: totals.sinCobrar })}</span>}
        <button type="submit" className="fb-btn fb-btn--primary" disabled={saving || !nombre.trim() || selected.size === 0}>
          {saving ? t('common.saving') : isEdit ? t('finances.saveAndRecalculate') : t('finances.generatePayout')}
        </button>
      </div>
    </form>
  )
}
