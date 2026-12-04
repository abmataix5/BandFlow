import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconSparkles, IconSend, IconClose, IconCalendar, IconPin, IconCheckCircle, IconPlus, IconMusicNote, IconEdit, IconChevronDown } from '../icons'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import { askAssistant } from '../../services/assistant/assistantService'
import { createEvent } from '../../services/events/eventService'
import { canManage, canHandleTreasury } from '../../utils/roles'
import { eventTypeLabel, transportLabel, uniformLabel } from '../../utils/eventLabels'
import { getIntlLocale } from '../../utils/date'
import AskWidget from './AskWidget'
import './Assistant.scss'

/** Mensajes que se reenvían al modelo como contexto. */
const HISTORY_LIMIT = 30

let nextId = 1
const newId = () => nextId++

/** Texto simple con **negrita** y saltos de línea (sin HTML del modelo). */
function RichText({ text }) {
  return text.split('\n').map((line, i) => (
    <p key={i}>
      {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
        part.startsWith('**') && part.endsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : part,
      )}
    </p>
  ))
}

/** Agrupa los convocados por instrumento, en el orden en que aparecen. */
function groupByInstrument(members, fallback) {
  const groups = new Map()
  members.forEach((m) => {
    const key = m.instrumento || fallback
    groups.set(key, [...(groups.get(key) ?? []), m.nombre])
  })
  return [...groups]
}

function DraftCard({ draft, status, onCreate, onDiscard }) {
  const { t, i18n } = useTranslation()
  const date = new Date(draft.fecha_hora)
  const when = Number.isNaN(date.getTime())
    ? draft.fecha_hora
    : date.toLocaleString(getIntlLocale(i18n.language), {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
      })
  const eventsPath = draft.tipo === 'calle' ? '/admin/eventos/calle' : '/admin/eventos/conciertos-ensayos'

  const rows = [
    [t('assistant.fieldType'), eventTypeLabel(draft, t)],
    [t('assistant.fieldMusicians'), draft.numero_musicos],
    [t('assistant.fieldTransport'), transportLabel(draft.transporte, t)],
    [t('assistant.fieldUniform'), uniformLabel(draft.uniforme, t, draft.uniforme_personalizado)],
    [t('assistant.fieldNotes'), draft.descripcion],
  ].filter(([, value]) => value !== null && value !== undefined && value !== '')

  return (
    <div className={`assistant-draft assistant-draft--${status.state}`}>
      <div className="assistant-draft__head">
        <IconCalendar />
        <span>{t('assistant.draftTitle')}</span>
      </div>
      <h3 className="assistant-draft__name">{draft.nombre}</h3>
      <p className="assistant-draft__when">{when}</p>
      {draft.lugar ? (
        <p className="assistant-draft__place">
          <IconPin /> {draft.lugar}
        </p>
      ) : null}
      {rows.length > 0 ? (
        <dl className="assistant-draft__rows">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {draft.members?.length ? (
        <details className="assistant-draft__members" open={draft.members.length <= 20}>
          <summary>{t('assistant.draftMembers', { count: draft.members.length })}</summary>
          <ul>
            {groupByInstrument(draft.members, t('assistant.noInstrument')).map(([instrument, names]) => (
              <li key={instrument}>
                <strong>{instrument}</strong>
                <span>{names.join(', ')}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {status.state === 'created' ? (
        <p className="assistant-draft__done">
          <IconCheckCircle /> {t('assistant.draftCreated')} · <Link to={eventsPath}>{t('assistant.draftView')}</Link>
        </p>
      ) : status.state === 'discarded' ? (
        <p className="assistant-draft__muted">{t('assistant.draftDiscarded')}</p>
      ) : (
        <>
          {status.error ? <p className="assistant-draft__error" role="alert">{status.error}</p> : null}
          <p className="assistant-draft__muted">{t('assistant.draftHint')}</p>
          <div className="assistant-draft__actions">
            <button type="button" className="fb-btn fb-btn--primary fb-btn--sm" onClick={onCreate} disabled={status.state === 'creating'}>
              <IconPlus /> {status.state === 'creating' ? t('assistant.draftCreating') : t('assistant.draftCreate')}
            </button>
            <button type="button" className="fb-btn fb-btn--ghost fb-btn--sm" onClick={onDiscard} disabled={status.state === 'creating'}>
              {t('assistant.draftDiscard')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default function Assistant() {
  const { t } = useTranslation()
  const { token, user } = useAuth()
  const { currentAssociation } = useAssociation()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [draftStatus, setDraftStatus] = useState({})
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const panelRef = useRef(null)
  const abortRef = useRef(null)

  const slug = currentAssociation?.slug
  const manager = canManage(currentAssociation)
  const treasury = canHandleTreasury(currentAssociation)

  // Al cambiar de asociación la conversación anterior no tiene sentido.
  useEffect(() => {
    abortRef.current?.abort()
    setMessages([])
    setDraftStatus({})
    setLoading(false)
  }, [slug])

  useEffect(() => () => abortRef.current?.abort(), [])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    inputRef.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  const send = useCallback(
    async (text) => {
      const question = text.trim()
      if (!question || loading || !slug) return

      const userMessage = { id: newId(), role: 'user', content: question }
      const conversation = [...messages, userMessage]
      setMessages(conversation)
      setInput('')
      setLoading(true)

      const controller = new AbortController()
      abortRef.current = controller

      try {
        const history = conversation
          .filter((m) => !m.error)
          .slice(-HISTORY_LIMIT)
          .map(({ role, content }) => ({ role, content }))
        const { reply, drafts, ask } = await askAssistant(token, slug, history, { signal: controller.signal })
        setMessages((prev) => [
          ...prev,
          { id: newId(), role: 'assistant', content: reply, ask, drafts: drafts.map((draft) => ({ key: newId(), draft })) },
        ])
      } catch (error) {
        if (error.name === 'AbortError') return
        setMessages((prev) => [...prev, { id: newId(), role: 'assistant', content: error.message || t('assistant.error'), error: true }])
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
          setLoading(false)
          inputRef.current?.focus()
        }
      }
    },
    [loading, messages, slug, t, token],
  )

  const createDraft = async (key, draft) => {
    setDraftStatus((prev) => ({ ...prev, [key]: { state: 'creating' } }))
    try {
      await createEvent(token, slug, draft)
      setDraftStatus((prev) => ({ ...prev, [key]: { state: 'created' } }))
    } catch (error) {
      setDraftStatus((prev) => ({ ...prev, [key]: { state: 'idle', error: error.message } }))
    }
  }

  const reset = () => {
    abortRef.current?.abort()
    setMessages([])
    setDraftStatus({})
    setLoading(false)
    inputRef.current?.focus()
  }

  if (!currentAssociation) return null

  const suggestions = [
    ...t('assistant.suggestions', { returnObjects: true }),
    ...(treasury ? [t('assistant.suggestionTreasury')] : []),
    ...(manager ? [t('assistant.suggestionManage')] : []),
  ]
  const welcomeExtra = `${treasury ? t('assistant.welcomeTreasury') : ''}${manager ? t('assistant.welcomeManage') : ''}`
  const firstName = user?.first_name || user?.name?.split(' ')[0] || ''
  const lastMessage = messages[messages.length - 1]
  const pendingAsk = !loading && lastMessage?.role === 'assistant' ? lastMessage.ask : null

  return (
    <>
      <aside
        ref={panelRef}
        className={`assistant-panel ${open ? 'assistant-panel--open' : ''}`}
        role="dialog"
        aria-label={t('assistant.title')}
        aria-hidden={!open}
        inert={open ? undefined : true}
      >
        <header className="assistant-panel__header">
          <span className="assistant-panel__avatar" aria-hidden>
            <IconMusicNote />
            <span className={`assistant-panel__status-dot ${loading ? 'assistant-panel__status-dot--busy' : ''}`} />
          </span>
          <div className="assistant-panel__titles">
            <h2>{t('assistant.title')}</h2>
            <p>
              <span className="assistant-panel__status">{loading ? t('assistant.typing') : t('assistant.online')}</span>
              <span aria-hidden> · </span>
              {t('assistant.subtitle')}
            </p>
          </div>
          <div className="assistant-panel__tools">
            {messages.length > 0 ? (
              <button type="button" className="assistant-panel__icon-btn" onClick={reset} aria-label={t('assistant.clear')} title={t('assistant.clear')}>
                <IconEdit />
              </button>
            ) : null}
            <button type="button" className="assistant-panel__icon-btn" onClick={() => setOpen(false)} aria-label={t('assistant.close')} title={t('assistant.close')}>
              <IconChevronDown />
            </button>
          </div>
        </header>

        <div className="assistant-panel__messages" ref={listRef} aria-live="polite">
          {messages.length === 0 ? (
            <div className="assistant-welcome">
              <p className="assistant-welcome__hello">{t('assistant.hello', { name: firstName ? `, ${firstName}` : '' })}</p>
              <p>{t('assistant.welcome', { extra: welcomeExtra })}</p>
              <div className="assistant-welcome__suggestions">
                {suggestions.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {messages.map((m) => (
            <div key={m.id} className={`assistant-msg assistant-msg--${m.role} ${m.error ? 'assistant-msg--error' : ''}`}>
              <div className="assistant-msg__bubble">
                <RichText text={m.content} />
              </div>
              {m.ask && m === lastMessage && pendingAsk ? <AskWidget ask={m.ask} onAnswer={send} disabled={loading} /> : null}
              {m.drafts?.map(({ key, draft }) => (
                <DraftCard
                  key={key}
                  draft={draft}
                  status={draftStatus[key] ?? { state: 'idle' }}
                  onCreate={() => createDraft(key, draft)}
                  onDiscard={() => setDraftStatus((prev) => ({ ...prev, [key]: { state: 'discarded' } }))}
                />
              ))}
            </div>
          ))}

          {loading ? (
            <div className="assistant-msg assistant-msg--assistant">
              <div className="assistant-msg__bubble assistant-msg__bubble--typing">
                <span className="assistant-dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                <span>{t('assistant.thinking')}</span>
              </div>
              <p className="assistant-msg__hint">{t('assistant.slowHint')}</p>
            </div>
          ) : null}
        </div>

        <form
          className="assistant-panel__form"
          onSubmit={(event) => {
            event.preventDefault()
            send(input)
          }}
        >
          <textarea
            ref={inputRef}
            value={input}
            rows={1}
            maxLength={4000}
            placeholder={pendingAsk ? t('assistant.askPlaceholder') : t('assistant.placeholder')}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                send(input)
              }
            }}
          />
          <button type="submit" className="assistant-panel__send" disabled={loading || !input.trim()} aria-label={t('assistant.send')}>
            <IconSend />
          </button>
        </form>
      </aside>

      <button
        type="button"
        className={`assistant-fab ${open ? 'assistant-fab--open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? t('assistant.close') : t('assistant.open')}
        title={open ? t('assistant.close') : t('assistant.open')}
      >
        {open ? <IconClose /> : <IconSparkles />}
      </button>
    </>
  )
}
