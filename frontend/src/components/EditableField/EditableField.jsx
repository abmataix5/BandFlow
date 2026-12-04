import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { IconCheck, IconClose, IconEdit } from '../icons'
import './EditableField.scss'

export default function EditableField({
  label,
  value = '',
  icon: Icon,
  onChange,
  onSave,
  placeholder,
  type = 'text',
  multiline = false,
  disabled = false,
  required = false,
  hint,
}) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [localValue, setLocalValue] = useState(value)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    setLocalValue(value)
  }, [value])

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select?.()
    }
  }, [editing])

  const handleStartEdit = () => {
    if (disabled) return
    setLocalValue(value)
    setEditing(true)
  }

  const handleSave = async () => {
    const trimmed = typeof localValue === 'string' ? localValue.trim() : localValue
    if (required && !trimmed) return
    setSaving(true)
    try {
      if (onSave) await onSave(trimmed)
      else if (onChange) onChange(trimmed)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setLocalValue(value)
    setEditing(false)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !multiline) { e.preventDefault(); handleSave() }
    if (e.key === 'Escape') handleCancel()
  }

  const displayValue = value || ''
  const isEmpty = !displayValue

  if (editing) {
    return (
      <div className="editable-field editable-field--editing">
        {Icon && (
          <div className="editable-field-icon">
            <Icon />
          </div>
        )}
        <div className="editable-field-body">
          <span className="editable-field-label">{label}</span>
          <div className="editable-field-edit">
            {multiline ? (
              <textarea
                ref={inputRef}
                value={localValue}
                onChange={(e) => setLocalValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                rows={3}
                className="editable-field-input"
              />
            ) : (
              <input
                ref={inputRef}
                type={type}
                value={localValue}
                onChange={(e) => setLocalValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className="editable-field-input"
              />
            )}
            {hint && <span className="editable-field-hint">{hint}</span>}
          </div>
        </div>
        <div className="editable-field-actions">
          <button
            type="button"
            className="editable-field-btn editable-field-btn--save"
            onClick={handleSave}
            disabled={saving}
            title={t('common.save')}
          >
            {saving ? <span className="editable-field-spinner" /> : <IconCheck />}
          </button>
          <button
            type="button"
            className="editable-field-btn editable-field-btn--cancel"
            onClick={handleCancel}
            title={t('common.cancel')}
          >
            <IconClose />
          </button>
        </div>
      </div>
    )
  }

  return (
    <button
      type="button"
      className={`editable-field ${isEmpty ? 'editable-field--empty' : ''} ${disabled ? 'editable-field--disabled' : ''}`}
      onClick={handleStartEdit}
      disabled={disabled}
      aria-label={`${label}: ${isEmpty ? t('association.emptyValue') : displayValue}`}
    >
      {Icon && (
        <div className="editable-field-icon">
          <Icon />
        </div>
      )}
      <div className="editable-field-body">
        <span className="editable-field-label">{label}</span>
        <span className="editable-field-value">
          {isEmpty ? t('association.emptyValue') : displayValue}
        </span>
      </div>
      {!disabled && (
        <div className="editable-field-pencil" aria-hidden>
          <IconEdit />
        </div>
      )}
    </button>
  )
}
