import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import DatePicker from 'react-datepicker'
import { es, enUS, ca } from 'date-fns/locale'
import { format, parseISO, isValid } from 'date-fns'
import {
  IconBus,
  IconCalendar,
  IconClose,
  IconDocument,
  IconLibrary,
  IconMusicBook,
  IconPin,
  IconShirt,
  IconStack,
  IconTag,
  IconUsers,
} from '../icons'
import { createEvent, updateEvent } from '../../services/events/eventService'
import { fetchRepertoires } from '../../services/repertoire/repertoireService'
import 'react-datepicker/dist/react-datepicker.css'
import './EventModal.scss'

const LOCALE_MAP = { es, en: enUS, ca }

const TIPOS_CALLE = ['calle', 'personalizado']
const TIPOS_CONCIERTOS_ENSAYOS = ['concierto', 'ensayo', 'personalizado']
const TRANSPORTES = ['bus', 'coche', 'sin']
const TAGS_PRESETS = ['entrada', 'dinar', 'sopar', 'postdinar', 'postsopar', 'todo_el_dia']
const UNIFORMES = ['verano', 'chaqueta', 'completo', 'camiseta', 'personalizado']
const REPERTORIOS = ['completo', 'personalizado']

export default function EventModal({ event, association, eventType = 'conciertos-ensayos', onClose, onSuccess, token }) {
  const isEdit = !!event
  const isCalle = eventType === 'calle'
  const TIPOS = isCalle ? TIPOS_CALLE : TIPOS_CONCIERTOS_ENSAYOS
  const { t, i18n } = useTranslation()
  const dateLocale = LOCALE_MAP[i18n.language] || es

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [nombre, setNombre] = useState('')
  const [fechaHora, setFechaHora] = useState(null)
  const [lugar, setLugar] = useState('')
  const [tipo, setTipo] = useState('ensayo')
  const [tipoPersonalizado, setTipoPersonalizado] = useState('')
  const [numeroMusicos, setNumeroMusicos] = useState('')
  const [transporte, setTransporte] = useState('')
  const [uniforme, setUniforme] = useState('')
  const [uniformePersonalizado, setUniformePersonalizado] = useState('')
  const [repertorio, setRepertorio] = useState('')
  const [repertorioPersonalizado, setRepertorioPersonalizado] = useState('')
  const [repertoireId, setRepertoireId] = useState('')
  const [libraryRepertoires, setLibraryRepertoires] = useState([])
  const [descripcion, setDescripcion] = useState('')
  const [tags, setTags] = useState([])
  const [tagPersonalizada, setTagPersonalizada] = useState('')

  // Programas de la biblioteca de repertorio que se pueden vincular al acto.
  useEffect(() => {
    if (!token || !association?.slug) return undefined
    const controller = new AbortController()
    fetchRepertoires(token, association.slug, { signal: controller.signal }).then(setLibraryRepertoires).catch(() => {})
    return () => controller.abort()
  }, [token, association?.slug])

  useEffect(() => {
    if (event) {
      setNombre(event.nombre || '')
      setFechaHora(event.fecha_hora ? (isValid(parseISO(event.fecha_hora)) ? parseISO(event.fecha_hora) : null) : null)
      setLugar(event.lugar || '')
      setTipo(event.tipo || 'ensayo')
      setTipoPersonalizado(event.tipo_personalizado || '')
      setNumeroMusicos(event.numero_musicos != null ? String(event.numero_musicos) : '')
      setTransporte(event.transporte || '')
      setUniforme(event.uniforme || '')
      setUniformePersonalizado(event.uniforme_personalizado || '')
      setRepertorio(event.repertorio || '')
      setRepertorioPersonalizado(event.repertorio_personalizado || '')
      setRepertoireId(event.repertoire_id ? String(event.repertoire_id) : '')
      setDescripcion(event.descripcion || '')
      const evTags = event.tags || []
      setTags(evTags.filter((t) => !t.startsWith('personalizada:')))
      const custom = evTags.find((t) => t.startsWith('personalizada:'))
      setTagPersonalizada(custom ? custom.replace(/^personalizada:/, '') : '')
    } else {
      const now = new Date()
      now.setMinutes(0, 0, 0)
      setFechaHora(now)
      setNombre('')
      setLugar('')
      setTipo(eventType === 'calle' ? 'calle' : 'concierto')
      setTipoPersonalizado('')
      setNumeroMusicos('')
      setTransporte('')
      setUniforme('')
      setUniformePersonalizado('')
      setRepertorio('')
      setRepertorioPersonalizado('')
      setDescripcion('')
      setTags([])
      setTagPersonalizada('')
    }
  }, [event, eventType])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!token || !association?.slug) return
    setError('')
    setLoading(true)
    try {
      const payload = {
        nombre: nombre.trim(),
        fecha_hora: fechaHora ? format(fechaHora, "yyyy-MM-dd'T'HH:mm:ss") : null,
        lugar: lugar.trim() || null,
        tipo,
        tipo_personalizado: tipo === 'personalizado' ? tipoPersonalizado.trim() || null : null,
        numero_musicos: numeroMusicos ? parseInt(numeroMusicos, 10) : null,
        transporte: transporte || null,
        uniforme: uniforme || null,
        uniforme_personalizado: uniforme === 'personalizado' ? uniformePersonalizado.trim() || null : null,
        repertorio: repertorio || null,
        repertorio_personalizado: repertorio === 'personalizado' ? repertorioPersonalizado.trim() || null : null,
        repertoire_id: repertoireId ? Number(repertoireId) : null,
        descripcion: descripcion.trim() || null,
        tags: (() => {
          const arr = [...tags]
          if (tagPersonalizada.trim()) arr.push(`personalizada:${tagPersonalizada.trim()}`)
          return arr.length ? arr : null
        })(),
      }
      if (isEdit) {
        await updateEvent(token, association.slug, event.id, payload)
      } else {
        await createEvent(token, association.slug, payload)
      }
      onSuccess?.()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const tipoLabel = (k) => t(`eventsPage.tipo${k.charAt(0).toUpperCase() + k.slice(1)}`)
  const transporteLabel = (k) => t(`eventsPage.transporte${k.charAt(0).toUpperCase() + k.slice(1)}`)
  const uniformeLabel = (k) => t(`eventsPage.uniforme${k.charAt(0).toUpperCase() + k.slice(1)}`)
  const repertorioLabel = (k) => t(`eventsPage.repertorio${k.charAt(0).toUpperCase() + k.slice(1)}`)

  if (!association) return null

  return (
    <div className="event-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="event-modal" onClick={(e) => e.stopPropagation()}>
        <div className="event-modal-header">
          <div className="event-modal-header-title">
            <div className="event-modal-header-icon" aria-hidden>
              <IconCalendar />
            </div>
            <h2>{isEdit ? t('eventsPage.updateEvent') : t('eventsPage.createEvent')}</h2>
          </div>
          <button type="button" className="event-modal-close" onClick={onClose} aria-label={t('common.close')}>
            <IconClose />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="event-modal-form">
          {error && <div className="event-modal-error">{error}</div>}

          {/* Sección: Información básica */}
          <section className="event-modal-section">
            <h3 className="event-modal-section-title">
              <IconTag className="event-modal-section-icon" aria-hidden />
              {t('eventsPage.sectionBasic')}
            </h3>
            <div className="event-modal-section-content">
              <div className="event-modal-field">
                <label htmlFor="event-nombre">{t('eventsPage.nombre')} *</label>
                <div className="event-modal-input-wrap">
                  <IconTag className="event-modal-field-icon" aria-hidden />
                  <input
                    id="event-nombre"
                    type="text"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder={t('eventsPage.nombrePlaceholder')}
                    required
                  />
                </div>
              </div>
              <div className="event-modal-field">
                <label htmlFor="event-fecha">{t('eventsPage.fechaHora')} *</label>
                <div className="event-modal-input-wrap event-modal-input-wrap--datepicker">
                  <IconCalendar className="event-modal-field-icon" aria-hidden />
                  <DatePicker
                    id="event-fecha"
                    selected={fechaHora}
                    onChange={setFechaHora}
                    showTimeSelect
                    timeFormat="HH:mm"
                    timeIntervals={15}
                    dateFormat="dd/MM/yyyy HH:mm"
                    locale={dateLocale}
                    placeholderText={t('eventsPage.fechaHoraPlaceholder')}
                    className="event-modal-date-input"
                    popperClassName="event-modal-datepicker-popper"
                    showMonthDropdown
                    showYearDropdown
                    dropdownMode="select"
                  />
                </div>
              </div>
              <div className="event-modal-field">
                <label htmlFor="event-lugar">{t('eventsPage.lugar')}</label>
                <div className="event-modal-input-wrap">
                  <IconPin className="event-modal-field-icon" aria-hidden />
                  <input
                    id="event-lugar"
                    type="text"
                    value={lugar}
                    onChange={(e) => setLugar(e.target.value)}
                    placeholder={t('eventsPage.lugarPlaceholder')}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Sección: Detalles del evento */}
          <section className="event-modal-section">
            <h3 className="event-modal-section-title">
              <IconStack className="event-modal-section-icon" aria-hidden />
              {t('eventsPage.sectionDetails')}
            </h3>
            <div className="event-modal-section-content">
              <div className="event-modal-row">
                <div className="event-modal-field">
                  <label htmlFor="event-tipo">{t('eventsPage.tipo')}</label>
                  <div className="event-modal-input-wrap">
                    <IconStack className="event-modal-field-icon" aria-hidden />
                    <select id="event-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                      {TIPOS.map((k) => (
                        <option key={k} value={k}>{tipoLabel(k)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                {tipo === 'personalizado' && (
                  <div className="event-modal-field">
                    <label htmlFor="event-tipo-custom">{t('eventsPage.tipoPersonalizadoPlaceholder')}</label>
                    <input
                      id="event-tipo-custom"
                      type="text"
                      value={tipoPersonalizado}
                      onChange={(e) => setTipoPersonalizado(e.target.value)}
                      placeholder={t('eventsPage.tipoPersonalizadoPlaceholder')}
                      className="event-modal-input"
                    />
                  </div>
                )}
              </div>
              <div className="event-modal-row">
                <div className="event-modal-field">
                  <label htmlFor="event-numero">{t('eventsPage.numeroMusicos')}</label>
                  <div className="event-modal-input-wrap">
                    <IconUsers className="event-modal-field-icon" aria-hidden />
                    <input
                      id="event-numero"
                      type="number"
                      min="1"
                      value={numeroMusicos}
                      onChange={(e) => setNumeroMusicos(e.target.value)}
                    />
                  </div>
                </div>
                <div className="event-modal-field">
                  <label htmlFor="event-transporte">{t('eventsPage.transporte')}</label>
                  <div className="event-modal-input-wrap">
                    <IconBus className="event-modal-field-icon" aria-hidden />
                    <select id="event-transporte" value={transporte} onChange={(e) => setTransporte(e.target.value)}>
                      <option value="">—</option>
                      {TRANSPORTES.map((k) => (
                        <option key={k} value={k}>{transporteLabel(k)}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <div className="event-modal-row">
                <div className="event-modal-field">
                  <label htmlFor="event-uniforme">{t('eventsPage.uniforme')}</label>
                  <div className="event-modal-input-wrap">
                    <IconShirt className="event-modal-field-icon" aria-hidden />
                    <select id="event-uniforme" value={uniforme} onChange={(e) => setUniforme(e.target.value)}>
                      <option value="">—</option>
                      {UNIFORMES.map((k) => (
                        <option key={k} value={k}>{uniformeLabel(k)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                {uniforme === 'personalizado' && (
                  <div className="event-modal-field">
                    <label>{t('eventsPage.uniformePersonalizadoPlaceholder')}</label>
                    <input
                      type="text"
                      value={uniformePersonalizado}
                      onChange={(e) => setUniformePersonalizado(e.target.value)}
                      className="event-modal-input"
                    />
                  </div>
                )}
              </div>
              <div className="event-modal-field">
                <label htmlFor="event-repertorio">{t('eventsPage.repertorio')}</label>
                <div className="event-modal-input-wrap">
                  <IconLibrary className="event-modal-field-icon" aria-hidden />
                  <select id="event-repertorio" value={repertorio} onChange={(e) => setRepertorio(e.target.value)}>
                    <option value="">—</option>
                    {REPERTORIOS.map((k) => (
                      <option key={k} value={k}>{repertorioLabel(k)}</option>
                    ))}
                  </select>
                </div>
              </div>
              {libraryRepertoires.length > 0 && (
                <div className="event-modal-field">
                  <label htmlFor="event-programa">{t('repertoire.eventProgram')}</label>
                  <div className="event-modal-input-wrap">
                    <IconMusicBook className="event-modal-field-icon" aria-hidden />
                    <select id="event-programa" value={repertoireId} onChange={(e) => setRepertoireId(e.target.value)}>
                      <option value="">{t('repertoire.eventProgramNone')}</option>
                      {libraryRepertoires.map((r) => (
                        <option key={r.id} value={r.id}>{r.nombre} · {t('repertoire.worksCount', { count: r.num_obras })}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
              {repertorio === 'personalizado' && (
                <div className="event-modal-field">
                  <label>{t('eventsPage.repertorioPersonalizadoPlaceholder')}</label>
                  <textarea
                    value={repertorioPersonalizado}
                    onChange={(e) => setRepertorioPersonalizado(e.target.value)}
                    placeholder={t('eventsPage.repertorioPersonalizadoPlaceholder')}
                    rows={2}
                    className="event-modal-textarea"
                  />
                </div>
              )}
              <div className="event-modal-field">
                <label>{t('eventsPage.tagsLabel')}</label>
                <div className="event-modal-tags">
                  {TAGS_PRESETS.map((k) => (
                    <label key={k} className="event-modal-tag">
                      <input
                        type="checkbox"
                        checked={tags.includes(k)}
                        onChange={(e) => {
                          if (e.target.checked) setTags((prev) => [...prev, k])
                          else setTags((prev) => prev.filter((t) => t !== k))
                        }}
                      />
                      <span>#{t(`eventsPage.tag${k.split('_').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('')}`)}</span>
                    </label>
                  ))}
                  <div className="event-modal-tag event-modal-tag--custom">
                    <input
                      type="text"
                      value={tagPersonalizada}
                      onChange={(e) => setTagPersonalizada(e.target.value)}
                      placeholder={t('eventsPage.tagPersonalizadaPlaceholder')}
                      className="event-modal-tag-input"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Sección: Descripción */}
          <section className="event-modal-section">
            <h3 className="event-modal-section-title">
              <IconDocument className="event-modal-section-icon" aria-hidden />
              {t('eventsPage.sectionDescription')}
            </h3>
            <div className="event-modal-section-content">
              <div className="event-modal-field">
                <label htmlFor="event-desc">{t('eventsPage.descripcion')}</label>
                <div className="event-modal-input-wrap event-modal-input-wrap--textarea">
                  <IconDocument className="event-modal-field-icon event-modal-field-icon--textarea" aria-hidden />
                  <textarea
                    id="event-desc"
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    placeholder={t('eventsPage.descripcionPlaceholder')}
                    rows={3}
                  />
                </div>
              </div>
            </div>
          </section>

          <div className="event-modal-actions">
            <button type="button" className="event-modal-btn event-modal-btn--secondary" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="event-modal-btn event-modal-btn--primary" disabled={loading}>
              {loading ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
