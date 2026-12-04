import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconCheck, IconArrowRight } from '../icons'
import { getIntlLocale } from '../../utils/date'

/** Respuestas que excluyen a las demás en una pregunta de varias opciones. */
const EXCLUSIVE = /^(saltar|ninguna|ninguno|cap|skip|none)$/i
const SKIP = /^(saltar|skip|ometre)$/i

const INPUT_TYPES = { fecha_hora: 'datetime-local', fecha: 'date', hora: 'time', numero: 'number' }

/** Texto legible (y sin ambigüedad para el modelo) del valor de un campo. */
function describeValue(type, value, language) {
  const locale = getIntlLocale(language)
  if (type === 'fecha_hora') {
    return new Date(value).toLocaleString(locale, {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  }
  if (type === 'fecha') {
    return new Date(`${value}T12:00`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  }
  return value
}

/**
 * Pregunta guiada de Batutín: botones para elegir o un campo (fecha, hora,
 * número) para rellenar. La respuesta se envía como un mensaje normal.
 */
export default function AskWidget({ ask, onAnswer, disabled }) {
  const { t, i18n } = useTranslation()
  const [selected, setSelected] = useState([])
  const [value, setValue] = useState('')

  const inputType = INPUT_TYPES[ask.tipo]
  const options = ask.opciones ?? []

  const toggle = (option) => {
    setSelected((prev) => {
      if (prev.includes(option)) return prev.filter((o) => o !== option)
      if (EXCLUSIVE.test(option)) return [option]
      return [...prev.filter((o) => !EXCLUSIVE.test(o)), option]
    })
  }

  const submitValue = (event) => {
    event.preventDefault()
    if (value) onAnswer(describeValue(ask.tipo, value, i18n.language))
  }

  return (
    <div className="assistant-ask">
      {inputType ? (
        <form className="assistant-ask__field" onSubmit={submitValue}>
          <input
            type={inputType}
            value={value}
            min={inputType === 'number' ? 1 : undefined}
            step={inputType === 'datetime-local' || inputType === 'time' ? 300 : undefined}
            onChange={(event) => setValue(event.target.value)}
            disabled={disabled}
            aria-label={ask.pregunta}
          />
          <button type="submit" className="fb-btn fb-btn--primary fb-btn--sm" disabled={disabled || !value}>
            {t('assistant.askSend')} <IconArrowRight />
          </button>
        </form>
      ) : null}

      {options.length > 0 ? (
        <div className="assistant-ask__options" role="group" aria-label={ask.pregunta}>
          {options.map((option) => {
            const isSelected = selected.includes(option)
            return (
              <button
                key={option}
                type="button"
                className={[
                  'assistant-ask__chip',
                  isSelected ? 'assistant-ask__chip--selected' : '',
                  SKIP.test(option) ? 'assistant-ask__chip--skip' : '',
                ].join(' ')}
                aria-pressed={ask.multiple ? isSelected : undefined}
                disabled={disabled}
                onClick={() => (ask.multiple ? toggle(option) : onAnswer(option))}
              >
                {ask.multiple && isSelected ? <IconCheck /> : null}
                {option}
              </button>
            )
          })}
        </div>
      ) : null}

      {ask.multiple ? (
        <button
          type="button"
          className="fb-btn fb-btn--primary fb-btn--sm assistant-ask__continue"
          disabled={disabled || selected.length === 0}
          onClick={() => onAnswer(selected.join(', '))}
        >
          {t('assistant.askContinue')} <IconArrowRight />
        </button>
      ) : null}

      {ask.tipo === 'texto' ? <p className="assistant-ask__hint">{t('assistant.askOrType')}</p> : null}
    </div>
  )
}
