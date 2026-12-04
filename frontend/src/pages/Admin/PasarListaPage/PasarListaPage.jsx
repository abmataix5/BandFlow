import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { format, parseISO } from 'date-fns'
import { es, enUS, ca } from 'date-fns/locale'
import {
  IconArrowLeft,
  IconCalendar,
  IconCar,
  IconCheck,
  IconClipboard,
  IconClose,
  IconEdit,
  IconPin,
  IconSearch,
  IconQr,
} from '../../../components/icons'
import InstrumentIcon from '../../../components/InstrumentIcon/InstrumentIcon'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useBackNavigation } from '../../../hooks/useBackNavigation'
import { fetchEvent, updateAttendance } from '../../../services/events/eventService'
import CheckinQrModal from './CheckinQrModal'
import { compareBySurname, compareInstruments } from '../../../utils/instrumentOrder'
import './PasarListaPage.scss'

const LOCALE_MAP = { es, en: enUS, ca }
const SAVE_DELAY = 500

// Estado de cada músico: true = presente, false = falta, null = sin marcar.
const FILTERS = ['all', 'pending', 'present', 'absent']

function surnameFirst(m) {
  return m.last_name && m.first_name ? `${m.last_name}, ${m.first_name}` : m.name
}

function initials(m) {
  const a = m.first_name?.[0]
  const b = m.last_name?.[0]
  if (a && b) return (a + b).toUpperCase()
  const parts = (m.name || '?').split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[parts.length - 1]?.[0] || '')).toUpperCase() || '?'
}

function matchesSearch(m, search) {
  if (!search) return true
  const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const haystack = norm(`${m.name} ${m.last_name} ${m.first_name} ${m.instrument?.name ?? ''} ${m.notas ?? ''}`)
  return norm(search).split(/\s+/).filter(Boolean).every((term) => haystack.includes(term))
}

// Altura relativa de cada elemento para repartir columnas igualadas.
const HEADER_WEIGHT = 0.6
const rowWeight = (m, notes) => (notes[m.id] || m.conductor || m.estado === 'rechazado' ? 1 : 0.85)

/**
 * Reparte las secciones en `n` columnas de altura parecida, respetando el orden.
 * Si una sección no cabe entera, sigue en la columna siguiente con su título
 * repetido ("cont."): nunca queda una fila sin título ni huecos entre secciones.
 */
function splitIntoColumns(sections, n, weightOf) {
  if (n <= 1) return [sections.map((s) => ({ ...s, part: 0, continued: false }))]
  const total = sections.reduce((acc, s) => acc + HEADER_WEIGHT + s.members.reduce((a, m) => a + weightOf(m), 0), 0)
  const target = total / n
  const columns = Array.from({ length: n }, () => [])
  let col = 0
  let acc = 0
  for (const section of sections) {
    let chunk = null
    let part = 0
    for (const m of section.members) {
      const w = weightOf(m) + (chunk ? 0 : HEADER_WEIGHT)
      // Se pasa de columna cuando la fila quedaría más allá de la mitad del límite.
      if (col < n - 1 && acc + w / 2 > target * (col + 1)) {
        col += 1
        chunk = null
      }
      if (!chunk) {
        part += 1
        chunk = { ...section, members: [], part, continued: part > 1 }
        columns[col].push(chunk)
        acc += HEADER_WEIGHT
      }
      chunk.members.push(m)
      acc += weightOf(m)
    }
  }
  return columns.filter((c) => c.length > 0)
}

/** Número de columnas según el ancho de la pantalla (1 en móvil, 2 en escritorio, 3 muy ancho). */
function useColumnCount() {
  const read = () => {
    if (typeof window === 'undefined' || !window.matchMedia) return 1
    if (window.matchMedia('(min-width: 1800px)').matches) return 3
    if (window.matchMedia('(min-width: 1100px)').matches) return 2
    return 1
  }
  const [count, setCount] = useState(read)
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const queries = ['(min-width: 1800px)', '(min-width: 1100px)'].map((q) => window.matchMedia(q))
    const onChange = () => setCount(read())
    queries.forEach((q) => q.addEventListener('change', onChange))
    return () => queries.forEach((q) => q.removeEventListener('change', onChange))
  }, [])
  return count
}

export default function PasarListaPage() {
  const { eventId } = useParams()
  const { t, i18n } = useTranslation()
  const dateLocale = LOCALE_MAP[i18n.language] || es
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()

  const [event, setEvent] = useState(null)
  const goBack = useBackNavigation(event?.tipo === 'calle' ? '/admin/eventos/calle' : '/admin/eventos/conciertos-ensayos')
  const [attendance, setAttendance] = useState({})
  const [notes, setNotes] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saveState, setSaveState] = useState('idle') // idle | pending | saving | saved | error
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [editingNote, setEditingNote] = useState(null)
  const [qrOpen, setQrOpen] = useState(false)
  // Al cerrar el QR se recarga la lista para ver a quien ha fichado.
  const [reloadKey, setReloadKey] = useState(0)
  const columnCount = useColumnCount()

  // Cambios aún no enviados: { [memberId]: { asistio, notas? } }
  const pendingRef = useRef({})
  const timerRef = useRef(null)
  const savingRef = useRef(false)
  const apiRef = useRef({ token, slug: currentAssociation?.slug, eventId })
  useEffect(() => {
    apiRef.current = { token, slug: currentAssociation?.slug, eventId }
  })

  useEffect(() => {
    if (!token || !currentAssociation?.slug || !eventId) return
    setLoading(true)
    setLoadError('')
    fetchEvent(token, currentAssociation.slug, eventId)
      .then((ev) => {
        setEvent(ev)
        const att = {}
        const nts = {}
        ;(ev?.members || []).forEach((m) => {
          att[m.id] = m.asistio === null || m.asistio === undefined ? null : Boolean(m.asistio)
          nts[m.id] = m.notas || ''
        })
        setAttendance(att)
        setNotes(nts)
      })
      .catch((err) => {
        setLoadError(err.message)
        setEvent(null)
      })
      .finally(() => setLoading(false))
  }, [token, currentAssociation?.slug, eventId, reloadKey])

  const flush = useCallback(async () => {
    clearTimeout(timerRef.current)
    const changes = pendingRef.current
    const ids = Object.keys(changes)
    if (ids.length === 0 || savingRef.current) return
    const { token: tk, slug, eventId: id } = apiRef.current
    pendingRef.current = {}
    savingRef.current = true
    setSaveState('saving')
    try {
      await updateAttendance(tk, slug, id, ids.map((memberId) => ({ id: Number(memberId), ...changes[memberId] })))
      savingRef.current = false
      if (Object.keys(pendingRef.current).length > 0) {
        flush()
      } else {
        setSaveState('saved')
      }
    } catch {
      // Se devuelven a la cola sin pisar cambios más recientes.
      pendingRef.current = { ...changes, ...pendingRef.current }
      savingRef.current = false
      setSaveState('error')
    }
  }, [])

  const queue = (memberId, change) => {
    pendingRef.current[memberId] = { ...pendingRef.current[memberId], ...change }
    setSaveState('pending')
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(flush, SAVE_DELAY)
  }

  // Al salir de la página se envía lo que quede pendiente.
  useEffect(() => () => {
    clearTimeout(timerRef.current)
    if (Object.keys(pendingRef.current).length > 0) flush()
  }, [flush])

  // Aviso del navegador si se cierra la pestaña con cambios sin guardar.
  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (Object.keys(pendingRef.current).length > 0 || savingRef.current) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [])

  const setMark = (memberId, value) => {
    setAttendance((prev) => ({ ...prev, [memberId]: value }))
    queue(memberId, { asistio: value })
  }

  // Pulsar el mismo botón otra vez deshace la marca.
  const toggleMark = (memberId, value) => setMark(memberId, attendance[memberId] === value ? null : value)

  const markRemaining = (value) => {
    const ids = members.filter((m) => attendance[m.id] === null).map((m) => m.id)
    if (ids.length === 0) return
    setAttendance((prev) => {
      const next = { ...prev }
      ids.forEach((id) => { next[id] = value })
      return next
    })
    ids.forEach((id) => queue(id, { asistio: value }))
  }

  const saveNote = (memberId, value) => {
    const clean = value.trim()
    setNotes((prev) => ({ ...prev, [memberId]: clean }))
    queue(memberId, { asistio: attendance[memberId], notas: clean || null })
    setEditingNote(null)
  }

  const members = useMemo(() => event?.members || [], [event])

  const counts = useMemo(() => {
    const c = { all: members.length, pending: 0, present: 0, absent: 0 }
    members.forEach((m) => {
      const v = attendance[m.id]
      if (v === true) c.present += 1
      else if (v === false) c.absent += 1
      else c.pending += 1
    })
    return c
  }, [members, attendance])

  // Siempre por secciones (orden de la banda) y, dentro, por apellidos.
  const sections = useMemo(() => {
    const visible = members.filter((m) => {
      const v = attendance[m.id]
      if (filter === 'pending' && v !== null) return false
      if (filter === 'present' && v !== true) return false
      if (filter === 'absent' && v !== false) return false
      return matchesSearch({ ...m, notas: notes[m.id] }, search)
    })
    const map = new Map()
    ;[...visible]
      .sort((a, b) => compareInstruments(a.instrument, b.instrument) || compareBySurname(a, b))
      .forEach((m) => {
        const key = m.instrument ? m.instrument.name : '—'
        if (!map.has(key)) map.set(key, { key, instrument: m.instrument, members: [] })
        map.get(key).members.push(m)
      })
    return [...map.values()]
  }, [members, attendance, notes, filter, search])

  const columns = useMemo(
    () => splitIntoColumns(sections, columnCount, (m) => rowWeight(m, notes)),
    [sections, columnCount, notes],
  )

  const sectionTotals = useMemo(() => {
    const totals = {}
    members.forEach((m) => {
      const key = m.instrument ? m.instrument.name : '—'
      totals[key] ??= { total: 0, present: 0 }
      totals[key].total += 1
      if (attendance[m.id] === true) totals[key].present += 1
    })
    return totals
  }, [members, attendance])

  const eventDate = event?.fecha_hora ? parseISO(event.fecha_hora) : null
  const timeUnknown = eventDate && format(eventDate, 'HH:mm') === '00:00'

  const header = (
    <header className="pl-header">
      <button type="button" className="pl-back" onClick={goBack}>
        <IconArrowLeft aria-hidden />
        <span>{t('eventsPage.backToEvents')}</span>
      </button>
      <div className="pl-title-wrap">
        <p className="pl-eyebrow">{t('eventsPage.rollCall')}</p>
        <h1 className="pl-title">{event?.nombre}</h1>
        {eventDate && (
          <p className="pl-meta">
            <span>
              <IconCalendar aria-hidden />
              {format(eventDate, "EEEE d 'de' MMMM", { locale: dateLocale })}
              {' · '}
              {timeUnknown ? t('eventsPage.timeTbc') : format(eventDate, 'HH:mm')}
            </span>
            {event.lugar && (
              <span>
                <IconPin aria-hidden />
                {event.lugar}
              </span>
            )}
          </p>
        )}
      </div>
      {event && (
        <button type="button" className="fb-btn fb-btn--primary pl-qr-btn" onClick={() => setQrOpen(true)}>
          <IconQr aria-hidden /> {t('checkin.showQr')}
        </button>
      )}
      {qrOpen && (
        <CheckinQrModal
          token={token}
          slug={currentAssociation?.slug}
          event={event}
          onClose={() => {
            setQrOpen(false)
            setReloadKey((k) => k + 1)
          }}
        />
      )}
    </header>
  )

  if (loading) {
    return (
      <div className="pl-page" aria-busy="true">
        <div className="pl-skeleton pl-skeleton--header" />
        <div className="pl-skeleton pl-skeleton--bar" />
        {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="pl-skeleton pl-skeleton--row" />)}
        <span className="pl-sr-only" role="status">{t('common.loading')}</span>
      </div>
    )
  }

  if (loadError && !event) {
    return (
      <div className="pl-page">
        <div className="pl-alert" role="alert">{loadError}</div>
        <button type="button" className="pl-back" onClick={goBack}>
          <IconArrowLeft aria-hidden /> <span>{t('eventsPage.backToEvents')}</span>
        </button>
      </div>
    )
  }

  if (members.length === 0) {
    return (
      <div className="pl-page">
        {header}
        <div className="pl-empty">
          <IconClipboard aria-hidden />
          <p>{t('eventsPage.rollCallEmpty')}</p>
        </div>
      </div>
    )
  }

  const pct = (n) => `${(n / counts.all) * 100}%`
  const filterLabels = {
    all: t('eventsPage.rollCallFilterAll'),
    pending: t('eventsPage.rollCallPending'),
    present: t('eventsPage.rollCallPresentPlural'),
    absent: t('eventsPage.rollCallAbsentPlural'),
  }

  return (
    <div className="pl-page">
      {header}

      <section className="pl-panel" aria-label={t('eventsPage.rollCallSummary')}>
        <div className="pl-panel-top">
          <p className="pl-progress-text">
            <strong>{counts.present}</strong> {t('eventsPage.rollCallOf', { total: counts.all })}
            {counts.pending > 0 && <span className="pl-progress-pending"> · {t('eventsPage.rollCallLeft', { count: counts.pending })}</span>}
          </p>
          <p className={`pl-save pl-save--${saveState}`} role="status" aria-live="polite">
            {saveState === 'saving' || saveState === 'pending' ? (
              <><span className="pl-spinner" aria-hidden />{t('common.saving')}</>
            ) : saveState === 'saved' ? (
              <><IconCheck aria-hidden />{t('eventsPage.rollCallSaved')}</>
            ) : saveState === 'error' ? (
              <>
                {t('eventsPage.rollCallSaveError')}
                <button type="button" className="pl-retry" onClick={flush}>{t('common.retry')}</button>
              </>
            ) : null}
          </p>
        </div>

        <div
          className="pl-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={counts.all}
          aria-valuenow={counts.present + counts.absent}
          aria-label={t('eventsPage.rollCallProgress')}
        >
          <span className="pl-progress-present" style={{ width: pct(counts.present) }} />
          <span className="pl-progress-absent" style={{ width: pct(counts.absent) }} />
        </div>

        <div className="pl-filters" role="group" aria-label={t('eventsPage.rollCallFilterLabel')}>
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              className={`pl-filter pl-filter--${f} ${filter === f ? 'is-active' : ''}`}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              <span>{filterLabels[f]}</span>
              <span className="pl-filter-count">{counts[f]}</span>
            </button>
          ))}
        </div>

        <div className="pl-tools">
          <div className="pl-search">
            <IconSearch aria-hidden className="pl-search-icon" />
            <label htmlFor="pl-search-input" className="pl-sr-only">{t('eventsPage.rollCallSearch')}</label>
            <input
              id="pl-search-input"
              type="search"
              className="pl-search-input"
              placeholder={t('eventsPage.rollCallSearch')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setSearch('')}
              autoComplete="off"
            />
            {search && (
              <button type="button" className="pl-search-clear" onClick={() => setSearch('')} aria-label={t('membersPage.searchClear')}>
                <IconClose aria-hidden />
              </button>
            )}
          </div>
          <div className="pl-bulk">
            <button type="button" className="pl-bulk-btn pl-bulk-btn--present" onClick={() => markRemaining(true)} disabled={counts.pending === 0}>
              <IconCheck aria-hidden />
              {t('eventsPage.rollCallRemainingPresent')}
            </button>
            <button type="button" className="pl-bulk-btn pl-bulk-btn--absent" onClick={() => markRemaining(false)} disabled={counts.pending === 0}>
              <IconClose aria-hidden />
              {t('eventsPage.rollCallRemainingAbsent')}
            </button>
          </div>
        </div>
      </section>

      {sections.length === 0 ? (
        <div className="pl-empty pl-empty--filtered">
          <p>{t('eventsPage.rollCallNoMatch')}</p>
          <button type="button" className="pl-link" onClick={() => { setFilter('all'); setSearch('') }}>
            {t('membersPage.filterClear')}
          </button>
        </div>
      ) : (
        <div className="pl-sections" style={{ '--pl-columns': columns.length }}>
          {columns.map((column, ci) => (
          <div key={ci} className="pl-column">
          {column.map((section) => {
            const totals = sectionTotals[section.key]
            const headingId = `pl-sec-${section.key}-${section.part}`
            return (
              <section key={`${section.key}-${section.part}`} className="pl-section" aria-labelledby={headingId}>
                <h2 id={headingId} className="pl-section-title">
                  {section.instrument && <InstrumentIcon family={section.instrument.family} className="pl-section-icon" />}
                  <span>{section.instrument ? section.instrument.name : t('membersPage.noInstrument')}</span>
                  {section.continued && <span className="pl-section-cont">{t('eventsPage.rollCallContinued')}</span>}
                  <span className={`pl-section-count ${totals.present === totals.total ? 'is-complete' : ''}`}>
                    {totals.present}/{totals.total}
                  </span>
                </h2>
                <ul className="pl-list">
                  {section.members.map((m) => {
                    const mark = attendance[m.id]
                    const state = mark === true ? 'present' : mark === false ? 'absent' : 'pending'
                    const note = notes[m.id]
                    return (
                      <li key={m.id} className={`pl-row pl-row--${state}`}>
                        <button
                          type="button"
                          className="pl-row-main"
                          onClick={() => toggleMark(m.id, true)}
                          aria-label={`${m.name}: ${mark === true ? t('eventsPage.rollCallUndo') : t('eventsPage.rollCallMarkPresent')}`}
                        >
                          <span className="pl-avatar" aria-hidden>
                            {mark === true ? <IconCheck /> : mark === false ? <IconClose /> : initials(m)}
                          </span>
                          <span className="pl-row-text">
                            <span className="pl-name">{surnameFirst(m)}</span>
                            <span className="pl-row-badges">
                              {m.estado === 'rechazado' && (
                                <span className="pl-declined-chip" title={m.motivo || undefined}>
                                  {t('eventsPage.rollCallDeclined')}{m.motivo ? `: ${m.motivo}` : ''}
                                </span>
                              )}
                              {note && <span className="pl-note-chip">{note}</span>}
                              {m.conductor && (
                                <span className="pl-driver" title={t('eventsPage.rollCallDriver')}>
                                  <IconCar aria-hidden />
                                  <span>{t('eventsPage.rollCallDriver')}</span>
                                </span>
                              )}
                            </span>
                          </span>
                        </button>

                        <div className="pl-row-actions">
                          <button
                            type="button"
                            className="pl-icon-btn"
                            onClick={() => setEditingNote(editingNote === m.id ? null : m.id)}
                            aria-expanded={editingNote === m.id}
                            aria-label={t('eventsPage.rollCallEditNote', { name: m.name })}
                            title={t('eventsPage.rollCallNote')}
                          >
                            <IconEdit aria-hidden />
                          </button>
                          <div className="pl-mark" role="group" aria-label={m.name}>
                            <button
                              type="button"
                              className="pl-mark-btn pl-mark-btn--present"
                              aria-pressed={mark === true}
                              onClick={() => toggleMark(m.id, true)}
                              title={t('eventsPage.rollCallPresent')}
                            >
                              <IconCheck aria-hidden />
                              <span className="pl-mark-label">{t('eventsPage.rollCallPresent')}</span>
                            </button>
                            <button
                              type="button"
                              className="pl-mark-btn pl-mark-btn--absent"
                              aria-pressed={mark === false}
                              onClick={() => toggleMark(m.id, false)}
                              title={t('eventsPage.rollCallAbsent')}
                            >
                              <IconClose aria-hidden />
                              <span className="pl-mark-label">{t('eventsPage.rollCallAbsent')}</span>
                            </button>
                          </div>
                        </div>

                        {editingNote === m.id && (
                          <form
                            className="pl-note-form"
                            onSubmit={(e) => {
                              e.preventDefault()
                              saveNote(m.id, new FormData(e.currentTarget).get('note') || '')
                            }}
                          >
                            <label htmlFor={`pl-note-${m.id}`} className="pl-sr-only">{t('eventsPage.rollCallNote')}</label>
                            <input
                              id={`pl-note-${m.id}`}
                              name="note"
                              className="pl-note-input"
                              defaultValue={note}
                              placeholder={t('eventsPage.rollCallNotePlaceholder')}
                              maxLength={500}
                              autoFocus
                              onKeyDown={(e) => e.key === 'Escape' && setEditingNote(null)}
                            />
                            <button type="submit" className="pl-note-save">{t('common.save')}</button>
                          </form>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
          </div>
          ))}
        </div>
      )}
    </div>
  )
}
