import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconChevronDown, IconChevronUp, IconClose, IconPlus } from '../../../components/icons'
import { createRepertoire, fetchRepertoire, formatDuration, updateRepertoire } from '../../../services/repertoire/repertoireService'

/** Alta y edición de un repertorio: nombre y obras en orden. */
export default function RepertoireModal({ token, slug, repertoire, works, onClose, onSaved }) {
  const { t } = useTranslation()
  const [nombre, setNombre] = useState(repertoire?.nombre ?? '')
  const [descripcion, setDescripcion] = useState(repertoire?.descripcion ?? '')
  const [selected, setSelected] = useState(() => (repertoire?.obras ?? []).map((o) => o.id))
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // El listado trae solo los ids de las obras; el detalle, el orden exacto.
  useEffect(() => {
    if (!repertoire) return
    fetchRepertoire(token, slug, repertoire.id).then((r) => setSelected(r.obras.map((o) => o.id))).catch(() => {})
  }, [token, slug, repertoire])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const byId = useMemo(() => Object.fromEntries(works.map((w) => [w.id, w])), [works])
  const chosen = selected.map((id) => byId[id]).filter(Boolean)
  const total = chosen.reduce((sum, w) => sum + (w.duracion_segundos ?? 0), 0)
  const withoutDuration = chosen.filter((w) => !w.duracion_segundos).length

  const available = useMemo(() => {
    const term = search.trim().toLowerCase()
    return works.filter((w) => !selected.includes(w.id) && (!term || `${w.titulo} ${w.compositor ?? ''}`.toLowerCase().includes(term)))
  }, [works, selected, search])

  const move = (index, delta) => setSelected((prev) => {
    const next = [...prev]
    const target = index + delta
    if (target < 0 || target >= next.length) return prev
    ;[next[index], next[target]] = [next[target], next[index]]
    return next
  })

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    const payload = { nombre: nombre.trim(), descripcion: descripcion.trim() || null, obras: selected }
    try {
      if (repertoire) await updateRepertoire(token, slug, repertoire.id, payload)
      else await createRepertoire(token, slug, payload)
      onSaved(repertoire ? 'updated' : 'created')
      onClose()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <div className="fin-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="rep-title">
      <form className="fin-modal rep-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <header className="fin-modal-header">
          <h2 id="rep-title">{repertoire ? t('repertoire.editProgram') : t('repertoire.newProgram')}</h2>
          <button type="button" className="fin-modal-close" onClick={onClose} aria-label={t('common.close')}><IconClose /></button>
        </header>

        <div className="fin-modal-body">
          {error && <div className="fin-alert fin-alert--error">{error}</div>}

          <label className="fin-field">
            <span>{t('repertoire.programName')}</span>
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={255} required autoFocus placeholder={t('repertoire.programNamePlaceholder')} />
          </label>
          <label className="fin-field">
            <span>{t('repertoire.description')} <small>({t('common.optional')})</small></span>
            <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={2} maxLength={5000} />
          </label>

          <div className="rep-picker">
            <div className="rep-picker__head">
              <h3>{t('repertoire.programWorks')} <span>{chosen.length}</span></h3>
              <strong className="rep-total">{t('repertoire.totalDuration', { time: formatDuration(total, { long: true }) })}</strong>
            </div>
            {withoutDuration > 0 && <p className="rep-muted">{t('repertoire.withoutDuration', { count: withoutDuration })}</p>}

            {chosen.length === 0 ? (
              <p className="rep-muted rep-picker__empty">{t('repertoire.pickHint')}</p>
            ) : (
              <ol className="rep-order">
                {chosen.map((w, index) => (
                  <li key={w.id}>
                    <span className="rep-order__n">{index + 1}</span>
                    <span className="rep-order__title"><strong>{w.titulo}</strong><small>{w.compositor ?? ''}</small></span>
                    <span className="rep-order__time">{formatDuration(w.duracion_segundos)}</span>
                    <button type="button" className="fin-icon-btn" onClick={() => move(index, -1)} disabled={index === 0} aria-label={t('repertoire.moveUp')}><IconChevronUp /></button>
                    <button type="button" className="fin-icon-btn" onClick={() => move(index, 1)} disabled={index === chosen.length - 1} aria-label={t('repertoire.moveDown')}><IconChevronDown /></button>
                    <button type="button" className="fin-icon-btn fin-danger" onClick={() => setSelected((prev) => prev.filter((id) => id !== w.id))} aria-label={t('common.remove')}><IconClose /></button>
                  </li>
                ))}
              </ol>
            )}

            <input className="rep-search rep-picker__search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('repertoire.searchToAdd')} aria-label={t('repertoire.searchToAdd')} />
            <ul className="rep-available">
              {available.slice(0, 50).map((w) => (
                <li key={w.id}>
                  <button type="button" onClick={() => setSelected((prev) => [...prev, w.id])}>
                    <IconPlus aria-hidden />
                    <span><strong>{w.titulo}</strong><small>{[w.compositor, w.genero && t(`repertoire.genres.${w.genero}`), formatDuration(w.duracion_segundos)].filter((x) => x && x !== '—').join(' · ')}</small></span>
                  </button>
                </li>
              ))}
              {available.length === 0 && <li className="rep-muted">{works.length === 0 ? t('repertoire.noWorksYet') : t('repertoire.noResults')}</li>}
            </ul>
          </div>
        </div>

        <footer className="fin-modal-footer">
          <button type="button" className="fb-btn fb-btn--secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="fb-btn fb-btn--primary" disabled={saving || !nombre.trim()}>{saving ? t('common.saving') : t('common.save')}</button>
        </footer>
      </form>
    </div>
  )
}
