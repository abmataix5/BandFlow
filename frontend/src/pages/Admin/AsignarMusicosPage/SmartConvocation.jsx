import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconClose, IconPlus, IconSparkles } from '../../../components/icons'
import { fetchInstruments } from '../../../services/instruments/instrumentService'
import { proposeConvocation } from '../../../services/events/eventService'

const CRITERIA = ['equilibrado', 'nivel', 'reparto']
const FAMILY_KEYS = ['percusion', 'viento_metal', 'viento_madera']
const LEVEL_KEY = { amateur: 'levelAmateur', amateur_plus: 'levelAmateurPlus', profesional: 'levelProfesional' }

const emptyRow = () => ({ instrumento: '', cantidad: 1 })

/**
 * Convocatoria inteligente: se define la plantilla del acto (cuántos de cada
 * instrumento) y la app propone a quién convocar. La propuesta solo se aplica
 * cuando el usuario lo pide.
 */
export default function SmartConvocation({ token, slug, event, onApply }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState(() => (event.plantilla?.length ? event.plantilla : [emptyRow()]))
  const [criterio, setCriterio] = useState('equilibrado')
  const [instruments, setInstruments] = useState([])
  const [proposal, setProposal] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || instruments.length || !token) return
    fetchInstruments(token).then(setInstruments).catch(() => {})
  }, [open, instruments.length, token])

  const updateRow = (index, patch) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)))
    setProposal(null)
  }

  const validRows = rows.filter((r) => r.instrumento.trim() && Number(r.cantidad) > 0)
  const total = validRows.reduce((sum, r) => sum + Number(r.cantidad), 0)

  const propose = async () => {
    setLoading(true)
    setError('')
    try {
      setProposal(await proposeConvocation(token, slug, event.id, {
        plantilla: validRows.map((r) => ({ instrumento: r.instrumento.trim(), cantidad: Number(r.cantidad) })),
        criterio,
      }))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const proposedIds = proposal ? proposal.plazas.flatMap((p) => p.seleccionados.map((m) => m.id)) : []

  if (!open) {
    return (
      <button type="button" className="smart-conv-open" onClick={() => setOpen(true)}>
        <IconSparkles aria-hidden />
        <span>
          <strong>{t('convocation.title')}</strong>
          <small>{t('convocation.teaser')}</small>
        </span>
      </button>
    )
  }

  return (
    <section className="smart-conv" aria-labelledby="smart-conv-title">
      <header className="smart-conv__head">
        <h2 id="smart-conv-title"><IconSparkles aria-hidden /> {t('convocation.title')}</h2>
        <button type="button" className="smart-conv__close" onClick={() => setOpen(false)} aria-label={t('common.close')}><IconClose /></button>
      </header>

      <p className="smart-conv__help">{t('convocation.help')}</p>

      <datalist id="smart-conv-instruments">
        {FAMILY_KEYS.map((f) => <option key={f} value={t(`convocation.families.${f}`)} />)}
        {instruments.map((i) => <option key={i.id} value={i.name} />)}
      </datalist>

      <div className="smart-conv__rows">
        {rows.map((row, index) => (
          <div className="smart-conv__row" key={index}>
            <input
              className="smart-conv__qty"
              type="number"
              min="1"
              max="150"
              value={row.cantidad}
              onChange={(e) => updateRow(index, { cantidad: e.target.value })}
              aria-label={t('convocation.quantity')}
            />
            <input
              className="smart-conv__instrument"
              list="smart-conv-instruments"
              value={row.instrumento}
              placeholder={t('convocation.instrumentPlaceholder')}
              onChange={(e) => updateRow(index, { instrumento: e.target.value })}
              aria-label={t('convocation.instrument')}
            />
            <button type="button" className="smart-conv__remove" onClick={() => { setRows((prev) => prev.filter((_, i) => i !== index)); setProposal(null) }}
              disabled={rows.length === 1} aria-label={t('convocation.removeRow')}>
              <IconClose />
            </button>
          </div>
        ))}
        <button type="button" className="fb-btn fb-btn--ghost fb-btn--sm smart-conv__add" onClick={() => setRows((prev) => [...prev, emptyRow()])}>
          <IconPlus aria-hidden /> {t('convocation.addRow')}
        </button>
      </div>

      <div className="smart-conv__criteria" role="radiogroup" aria-label={t('convocation.criterion')}>
        {CRITERIA.map((c) => (
          <label key={c} className={`smart-conv__criterion ${criterio === c ? 'is-active' : ''}`}>
            <input type="radio" name="criterio" value={c} checked={criterio === c} onChange={() => { setCriterio(c); setProposal(null) }} />
            <strong>{t(`convocation.criteria.${c}`)}</strong>
            <small>{t(`convocation.criteria.${c}Hint`)}</small>
          </label>
        ))}
      </div>

      {error && <div className="asignar-musicos-error">{error}</div>}

      <div className="smart-conv__actions">
        <span className="smart-conv__total">{t('convocation.total', { count: total })}</span>
        <button type="button" className="fb-btn fb-btn--primary" onClick={propose} disabled={loading || validRows.length === 0}>
          {loading ? t('convocation.proposing') : t('convocation.propose')}
        </button>
      </div>

      {proposal && (
        <div className="smart-conv__result">
          <p className={`smart-conv__coverage ${proposal.cubiertos < proposal.pedidos ? 'is-short' : ''}`}>
            {t('convocation.coverage', { covered: proposal.cubiertos, requested: proposal.pedidos })}
          </p>

          {proposal.plazas.map((slot) => (
            <div key={slot.instrumento} className="smart-conv__slot">
              <h3>
                {slot.instrumento} <span>{slot.seleccionados.length}/{slot.cantidad}</span>
              </h3>
              {slot.faltan > 0 && <p className="smart-conv__missing">{t('convocation.missing', { count: slot.faltan })}</p>}
              <ul>
                {slot.seleccionados.map((m) => (
                  <li key={m.id}>
                    <strong>{m.nombre}</strong>
                    <span>
                      {[
                        m.instrumento,
                        m.nivel && t(`membersPage.${LEVEL_KEY[m.nivel]}`),
                        t('convocation.gigs', { count: m.actos_calle }),
                        m.asistencia_pct !== null ? t('convocation.attendance', { pct: m.asistencia_pct }) : null,
                        m.ya_convocado ? t('convocation.alreadyCalled') : null,
                      ].filter(Boolean).join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="smart-conv__apply">
            <button type="button" className="fb-btn fb-btn--primary" onClick={() => onApply(proposedIds, 'add')} disabled={proposedIds.length === 0}>
              {t('convocation.applyAdd')}
            </button>
            <button type="button" className="fb-btn fb-btn--secondary" onClick={() => onApply(proposedIds, 'replace')} disabled={proposedIds.length === 0}>
              {t('convocation.applyReplace')}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
