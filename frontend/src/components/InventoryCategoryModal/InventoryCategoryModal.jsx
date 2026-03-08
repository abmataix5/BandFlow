import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { HiTag, HiX } from 'react-icons/hi'
import './InventoryCategoryModal.scss'

const EMOJI_OPTIONS = ['📦', '🪑', '🎵', '🎸', '📋', '🔧', '💡', '🎤', '🎹', '🥁', '🎺', '🎻', '📚', '🏫', '🎒']

const EMPTY_FORM = { name: '', icon: '', description: '' }

export default function InventoryCategoryModal({ category, parent, onClose, onSave, loading, error }) {
  const { t } = useTranslation()
  const [form, setForm] = useState(EMPTY_FORM)

  useEffect(() => {
    if (category) {
      setForm({ name: category.name || '', icon: category.icon || '', description: category.description || '' })
    } else {
      setForm(EMPTY_FORM)
    }
  }, [category])

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const handleSubmit = (e) => {
    e.preventDefault()
    onSave({ name: form.name.trim(), icon: form.icon || null, description: form.description || null })
  }

  const isSubcategory = parent !== null && parent !== undefined
  const title = category
    ? t('inventoryPage.editCategory')
    : isSubcategory
      ? t('inventoryPage.addSubcategoryOf', { name: parent?.name })
      : t('inventoryPage.addCategory')

  return (
    <div className="invcm-overlay" role="dialog" aria-modal="true">
      <div className="invcm-modal">
        <div className="invcm-header">
          <div className="invcm-header-title">
            <div className="invcm-header-icon">
              {form.icon ? (
                <span className="invcm-header-emoji" aria-hidden>{form.icon}</span>
              ) : (
                <HiTag aria-hidden />
              )}
            </div>
            <h2 className="invcm-title">{title}</h2>
          </div>
          <button type="button" className="invcm-close" onClick={onClose} aria-label={t('common.close')}>
            <HiX />
          </button>
        </div>

        <form className="invcm-body" onSubmit={handleSubmit}>
          {error && <div className="invcm-error">{error}</div>}

          <div className="invcm-field">
            <label className="invcm-label">
              {t('inventoryPage.fieldName')} <span className="invcm-required">*</span>
            </label>
            <input
              className="invcm-input"
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder={t('inventoryPage.categoryNamePlaceholder')}
              required
              autoFocus
            />
          </div>

          <div className="invcm-field">
            <label className="invcm-label">{t('inventoryPage.fieldIcon')}</label>
            <div className="invcm-emoji-grid">
              {EMOJI_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={`invcm-emoji-btn ${form.icon === emoji ? 'is-active' : ''}`}
                  onClick={() => set('icon', form.icon === emoji ? '' : emoji)}
                  title={emoji}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="invcm-field">
            <label className="invcm-label">{t('inventoryPage.fieldDescription')}</label>
            <textarea
              className="invcm-textarea"
              rows={2}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder={t('inventoryPage.categoryDescPlaceholder')}
            />
          </div>

          <div className="invcm-footer">
            <button type="button" className="invcm-btn invcm-btn--cancel" onClick={onClose} disabled={loading}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="invcm-btn invcm-btn--save" disabled={loading}>
              {loading ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
