import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconClose, IconDownload, IconDocument, IconTrash, IconPlus } from '../../../components/icons'
import { fetchInstruments } from '../../../services/instruments/instrumentService'
import {
  createWork, deletePart, downloadPart, formatDuration, parseDuration, updateWork, uploadPart, viewPart,
} from '../../../services/repertoire/repertoireService'
import { cleanPartName, guessInstrument } from './partNames'

const MAX_MB = 25

/** Alta y edición de una obra, con la subida de sus particellas. */
export default function WorkModal({ token, slug, work: initialWork, generos, onClose, onChanged }) {
  const { t } = useTranslation()
  const [work, setWork] = useState(initialWork)
  const [form, setForm] = useState(() => ({
    titulo: initialWork?.titulo ?? '',
    compositor: initialWork?.compositor ?? '',
    arreglista: initialWork?.arreglista ?? '',
    genero: initialWork?.genero ?? '',
    duracion: initialWork?.duracion_segundos ? formatDuration(initialWork.duracion_segundos) : '',
    dificultad: initialWork?.dificultad ?? '',
    audio_url: initialWork?.audio_url ?? '',
    notas: initialWork?.notas ?? '',
  }))
  const [instruments, setInstruments] = useState([])
  const [pending, setPending] = useState([])
  const [uploading, setUploading] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const fileInput = useRef(null)

  useEffect(() => {
    fetchInstruments(token).then(setInstruments).catch(() => {})
  }, [token])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !uploading && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, uploading])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const duration = parseDuration(form.duracion)

  const save = async (e) => {
    e.preventDefault()
    if (duration === undefined) return setError(t('repertoire.durationInvalid'))
    setSaving(true)
    setError('')
    const payload = {
      titulo: form.titulo.trim(),
      compositor: form.compositor.trim() || null,
      arreglista: form.arreglista.trim() || null,
      genero: form.genero || null,
      duracion_segundos: duration,
      dificultad: form.dificultad ? Number(form.dificultad) : null,
      audio_url: form.audio_url.trim() || null,
      notas: form.notas.trim() || null,
    }
    try {
      const result = work ? await updateWork(token, slug, work.id, payload) : await createWork(token, slug, payload)
      setWork(result)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const pickFiles = (files) => {
    const list = Array.from(files || [])
    const tooBig = list.filter((f) => f.size > MAX_MB * 1024 * 1024)
    if (tooBig.length) setError(t('repertoire.fileTooBig', { name: tooBig[0].name, mb: MAX_MB }))
    setPending((prev) => [
      ...prev,
      ...list.filter((f) => f.size <= MAX_MB * 1024 * 1024).map((file, i) => ({
        key: `${file.name}-${Date.now()}-${i}`,
        file,
        nombre: cleanPartName(file.name),
        instrumentId: guessInstrument(file.name, instruments)?.id ?? '',
      })),
    ])
  }

  const updatePending = (key, patch) => setPending((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)))

  const uploadAll = async () => {
    setError('')
    let latest = work
    for (const [index, item] of pending.entries()) {
      setUploading({ done: index, total: pending.length })
      try {
        latest = await uploadPart(token, slug, work.id, { file: item.file, nombre: item.nombre.trim() || item.file.name, instrumentId: item.instrumentId })
        setPending((prev) => prev.filter((p) => p.key !== item.key))
      } catch (err) {
        setError(err.message)
        break
      }
    }
    setWork(latest)
    setUploading(null)
    onChanged()
  }

  const removePart = async (part) => {
    if (!window.confirm(t('repertoire.deletePartConfirm', { name: part.nombre }))) return
    try {
      await deletePart(token, slug, part.id)
      setWork((w) => ({ ...w, particellas: w.particellas.filter((p) => p.id !== part.id), num_particellas: w.num_particellas - 1 }))
      onChanged()
    } catch (err) {
      setError(err.message)
    }
  }

  const open = (part) => viewPart(token, slug, part.id).catch((err) => setError(err.message))

  return (
    <div className="fin-modal-overlay" onClick={() => !uploading && onClose()} role="dialog" aria-modal="true" aria-labelledby="work-title">
      <div className="fin-modal rep-modal" onClick={(e) => e.stopPropagation()}>
        <header className="fin-modal-header">
          <h2 id="work-title">{work ? work.titulo || t('repertoire.editWork') : t('repertoire.newWork')}</h2>
          <button type="button" className="fin-modal-close" onClick={onClose} disabled={!!uploading} aria-label={t('common.close')}><IconClose /></button>
        </header>

        <div className="fin-modal-body">
          {error && <div className="fin-alert fin-alert--error" role="alert">{error}</div>}

          <form onSubmit={save} className="rep-form">
            <label className="fin-field">
              <span>{t('repertoire.workTitle')}</span>
              <input value={form.titulo} onChange={set('titulo')} maxLength={255} required autoFocus={!work} placeholder="Paquito el chocolatero" />
            </label>
            <div className="fin-field-row">
              <label className="fin-field">
                <span>{t('repertoire.composer')}</span>
                <input value={form.compositor} onChange={set('compositor')} maxLength={255} />
              </label>
              <label className="fin-field">
                <span>{t('repertoire.arranger')} <small>({t('common.optional')})</small></span>
                <input value={form.arreglista} onChange={set('arreglista')} maxLength={255} />
              </label>
            </div>
            <div className="fin-field-row rep-field-row-3">
              <label className="fin-field">
                <span>{t('repertoire.genre')}</span>
                <select value={form.genero} onChange={set('genero')}>
                  <option value="">—</option>
                  {generos.map((g) => <option key={g} value={g}>{t(`repertoire.genres.${g}`)}</option>)}
                </select>
              </label>
              <label className="fin-field">
                <span>{t('repertoire.duration')}</span>
                <input value={form.duracion} onChange={set('duracion')} placeholder="4:30" inputMode="numeric" aria-invalid={duration === undefined} />
              </label>
              <label className="fin-field">
                <span>{t('repertoire.difficulty')}</span>
                <select value={form.dificultad} onChange={set('dificultad')}>
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{t('repertoire.grade', { n })}</option>)}
                </select>
              </label>
            </div>
            <label className="fin-field">
              <span>{t('repertoire.audioUrl')} <small>({t('common.optional')})</small></span>
              <input type="url" value={form.audio_url} onChange={set('audio_url')} placeholder="https://youtube.com/…" maxLength={500} />
            </label>
            <label className="fin-field">
              <span>{t('repertoire.notes')} <small>({t('common.optional')})</small></span>
              <textarea value={form.notas} onChange={set('notas')} rows={2} maxLength={5000} />
            </label>
            <div className="rep-form-actions">
              {saved && <span className="rep-saved" role="status">{t('repertoire.saved')}</span>}
              <button type="submit" className="fb-btn fb-btn--primary" disabled={saving || !form.titulo.trim()}>
                {saving ? t('common.saving') : work ? t('common.save') : t('repertoire.createAndAddParts')}
              </button>
            </div>
          </form>

          <section className="rep-parts" aria-labelledby="parts-title">
            <h3 id="parts-title">{t('repertoire.parts')} {work && <span>{work.particellas.length}</span>}</h3>
            {!work ? (
              <p className="rep-muted">{t('repertoire.saveFirst')}</p>
            ) : (
              <>
                {work.particellas.length > 0 && (
                  <ul className="rep-part-list">
                    {work.particellas.map((p) => (
                      <li key={p.id}>
                        <IconDocument aria-hidden />
                        <button type="button" className="rep-part-name" onClick={() => open(p)}>
                          <strong>{p.nombre}</strong>
                          <small>{p.instrumento ?? t('repertoire.generalPart')} · {(p.size / 1024 / 1024).toFixed(1)} MB</small>
                        </button>
                        <button type="button" className="fin-icon-btn" onClick={() => downloadPart(token, slug, p, work.titulo).catch((err) => setError(err.message))} aria-label={t('repertoire.download')} title={t('repertoire.download')}><IconDownload /></button>
                        <button type="button" className="fin-icon-btn fin-danger" onClick={() => removePart(p)} aria-label={t('repertoire.deletePart')} title={t('repertoire.deletePart')}><IconTrash /></button>
                      </li>
                    ))}
                  </ul>
                )}

                <div
                  className="rep-drop"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); pickFiles(e.dataTransfer.files) }}
                >
                  <p>{t('repertoire.dropHint')}</p>
                  <button type="button" className="fb-btn fb-btn--secondary fb-btn--sm" onClick={() => fileInput.current?.click()} disabled={!!uploading}>
                    <IconPlus aria-hidden /> {t('repertoire.chooseFiles')}
                  </button>
                  <input ref={fileInput} type="file" multiple accept="application/pdf,image/*" hidden onChange={(e) => { pickFiles(e.target.files); e.target.value = '' }} />
                </div>

                {pending.length > 0 && (
                  <div className="rep-pending">
                    <p className="rep-muted">{t('repertoire.reviewBeforeUpload')}</p>
                    {pending.map((p) => (
                      <div key={p.key} className="rep-pending-row">
                        <input value={p.nombre} onChange={(e) => updatePending(p.key, { nombre: e.target.value })} aria-label={t('repertoire.partName')} maxLength={120} />
                        <select value={p.instrumentId} onChange={(e) => updatePending(p.key, { instrumentId: e.target.value })} aria-label={t('repertoire.partInstrument')}>
                          <option value="">{t('repertoire.generalPart')}</option>
                          {instruments.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                        </select>
                        <button type="button" className="fin-icon-btn" onClick={() => setPending((prev) => prev.filter((x) => x.key !== p.key))} disabled={!!uploading} aria-label={t('common.remove')}><IconClose /></button>
                      </div>
                    ))}
                    <button type="button" className="fb-btn fb-btn--primary" onClick={uploadAll} disabled={!!uploading}>
                      {uploading ? t('repertoire.uploading', { done: uploading.done + 1, total: uploading.total }) : t('repertoire.uploadN', { count: pending.length })}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
