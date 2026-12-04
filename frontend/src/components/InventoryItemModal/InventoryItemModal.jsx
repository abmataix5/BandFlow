import { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { IconBox, IconClose, IconPlus, IconTrash } from '../icons'
import './InventoryItemModal.scss'

const EMPTY_FORM = {
  name: '',
  brand: '',
  description: '',
  quantity: 1,
  serial_number: '',
  purchase_year: '',
  category_id: '',
  custom_attributes: [],
}

export default function InventoryItemModal({ item, category, categories = [], onClose, onSave, loading, error }) {
  const { t } = useTranslation()
  // El modal se monta al abrirse: el formulario parte del ítem recibido.
  const [form, setForm] = useState(() =>
    item
      ? {
          name: item.name || '',
          brand: item.brand || '',
          description: item.description || '',
          quantity: item.quantity ?? 1,
          serial_number: item.serial_number || '',
          purchase_year: item.purchase_year || '',
          category_id: item.category_id ?? category?.id ?? '',
          custom_attributes: item.custom_attributes || [],
        }
      : { ...EMPTY_FORM, category_id: category?.id ?? '' },
  )

  // Flat list of all categories + subcategories for the selector
  const flatCategories = useMemo(() => {
    const flat = []
    for (const cat of categories) {
      flat.push({ id: cat.id, name: cat.name, icon: cat.icon, isChild: false })
      for (const sub of (cat.children || [])) {
        flat.push({ id: sub.id, name: sub.name, icon: sub.icon, isChild: true, parentName: cat.name })
      }
    }
    return flat
  }, [categories])

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const addAttr = () => setForm((prev) => ({
    ...prev,
    custom_attributes: [...prev.custom_attributes, { label: '', value: '' }],
  }))

  const updateAttr = (i, field, value) => setForm((prev) => ({
    ...prev,
    custom_attributes: prev.custom_attributes.map((a, idx) => idx === i ? { ...a, [field]: value } : a),
  }))

  const removeAttr = (i) => setForm((prev) => ({
    ...prev,
    custom_attributes: prev.custom_attributes.filter((_, idx) => idx !== i),
  }))

  const handleSubmit = (e) => {
    e.preventDefault()
    onSave({
      ...form,
      quantity: Math.max(1, Number(form.quantity) || 1),
      purchase_year: form.purchase_year ? Number(form.purchase_year) : null,
      category_id: form.category_id ? Number(form.category_id) : undefined,
      custom_attributes: form.custom_attributes.filter((a) => a.label.trim()),
    })
  }

  return (
    <div className="invim-overlay" role="dialog" aria-modal="true">
      <div className="invim-modal">
        <div className="invim-header">
          <div className="invim-header-title">
            <div className="invim-header-icon">
              {category?.icon
                ? <span className="invim-header-emoji" aria-hidden>{category.icon}</span>
                : <IconBox aria-hidden />
              }
            </div>
            <div>
              <h2 className="invim-title">
                {item ? t('inventoryPage.editItem') : t('inventoryPage.addItemIn', { category: category?.name })}
              </h2>
              {category && <p className="invim-subtitle">{category.name}</p>}
            </div>
          </div>
          <button type="button" className="invim-close" onClick={onClose} aria-label={t('common.close')}>
            <IconClose />
          </button>
        </div>

        <form className="invim-body" onSubmit={handleSubmit}>
          {error && <div className="invim-error">{error}</div>}

          {/* Category selector — only shown when editing or when there are multiple categories */}
          {(item || flatCategories.length > 1) && flatCategories.length > 0 && (
            <div className="invim-field">
              <label className="invim-label">
                {t('inventoryPage.fieldCategory')} <span className="invim-required">*</span>
              </label>
              <select
                className="invim-select"
                value={form.category_id}
                onChange={(e) => set('category_id', e.target.value)}
                required
              >
                <option value="">{t('inventoryPage.fieldCategoryPlaceholder')}</option>
                {flatCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.isChild ? `\u00a0\u00a0└ ` : ''}{cat.icon ? `${cat.icon} ` : ''}{cat.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="invim-row invim-row--2">
            <div className="invim-field">
              <label className="invim-label">
                {t('inventoryPage.fieldName')} <span className="invim-required">*</span>
              </label>
              <input
                className="invim-input"
                type="text"
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder={t('inventoryPage.itemNamePlaceholder')}
                required
                autoFocus
              />
            </div>
            <div className="invim-field">
              <label className="invim-label">{t('inventoryPage.fieldBrand')}</label>
              <input className="invim-input" type="text" value={form.brand} onChange={(e) => set('brand', e.target.value)} placeholder={t('inventoryPage.fieldBrandPlaceholder')} />
            </div>
          </div>

          <div className="invim-row invim-row--3">
            <div className="invim-field">
              <label className="invim-label">{t('inventoryPage.fieldQuantity')}</label>
              <input className="invim-input" type="number" min="1" value={form.quantity} onChange={(e) => set('quantity', e.target.value)} />
            </div>
            <div className="invim-field">
              <label className="invim-label">{t('inventoryPage.fieldSerialNumber')}</label>
              <input className="invim-input" type="text" value={form.serial_number} onChange={(e) => set('serial_number', e.target.value)} placeholder={t('inventoryPage.fieldSerialNumberPlaceholder')} />
            </div>
            <div className="invim-field">
              <label className="invim-label">{t('inventoryPage.fieldPurchaseYear')}</label>
              <input className="invim-input" type="number" min="1800" max="2100" value={form.purchase_year} onChange={(e) => set('purchase_year', e.target.value)} placeholder="Ej: 2022" />
            </div>
          </div>

          <div className="invim-field">
            <label className="invim-label">{t('inventoryPage.fieldDescription')}</label>
            <textarea className="invim-textarea" rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder={t('inventoryPage.fieldDescriptionPlaceholder')} />
          </div>

          <div className="invim-section-title">{t('inventoryPage.sectionCustomAttrs')}</div>

          {form.custom_attributes.map((attr, i) => (
            <div key={i} className="invim-attr-row">
              <input className="invim-input invim-input--attr-label" type="text" placeholder={t('inventoryPage.attrLabel')} value={attr.label} onChange={(e) => updateAttr(i, 'label', e.target.value)} />
              <input className="invim-input invim-input--attr-value" type="text" placeholder={t('inventoryPage.attrValue')} value={attr.value} onChange={(e) => updateAttr(i, 'value', e.target.value)} />
              <button type="button" className="invim-attr-remove" onClick={() => removeAttr(i)}>
                <IconTrash />
              </button>
            </div>
          ))}
          <button type="button" className="invim-add-attr-btn" onClick={addAttr}>
            <IconPlus />
            <span>{t('inventoryPage.addAttr')}</span>
          </button>

          <div className="invim-footer">
            <button type="button" className="invim-btn invim-btn--cancel" onClick={onClose} disabled={loading}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="invim-btn invim-btn--save" disabled={loading}>
              {loading ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
