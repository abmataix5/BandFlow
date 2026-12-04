import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  IconClose,
  IconDownload,
  IconNote,
  IconPaperclip,
  IconPhoto,
  IconPlus,
  IconTrash,
} from '../icons'
import { getStorageUrl } from '../../utils/storageUrl'
import './InventoryInstrumentModal.scss'

const EMPTY_FORM = {
  name: '',
  instrument_type_id: '',
  brand: '',
  number: '',
  serial_number: '',
  description: '',
  purchase_year: '',
  assigned_member_id: '',
  assigned_custom_name: '',
  custom_attributes: [],
}

export default function InventoryInstrumentModal({
  instrument, instrumentTypes, members,
  onClose, onSave, onDeleteFile,
  loading, error,
}) {
  const { t } = useTranslation()
  // El modal se monta al abrirse: el formulario parte del instrumento recibido
  // y no se reinicia si este cambia (p. ej. al borrar un adjunto), para no
  // perder lo que se esté editando.
  const [form, setForm] = useState(() =>
    instrument
      ? {
          name: instrument.name || '',
          instrument_type_id: instrument.instrument_type_id || '',
          brand: instrument.brand || '',
          number: instrument.number || '',
          serial_number: instrument.serial_number || '',
          description: instrument.description || '',
          purchase_year: instrument.purchase_year || '',
          assigned_member_id: instrument.assigned_member_id || '',
          assigned_custom_name: instrument.assigned_custom_name || '',
          custom_attributes: instrument.custom_attributes || [],
        }
      : EMPTY_FORM,
  )
  const [assignType, setAssignType] = useState(() => {
    if (instrument?.assigned_member_id) return 'member'
    if (instrument?.assigned_custom_name) return 'custom'
    return 'none'
  })

  // Pending files (not yet uploaded)
  const [pendingPhotos, setPendingPhotos] = useState([]) // { file, preview }
  const [pendingDocs, setPendingDocs] = useState([])     // { file }

  const photoInputRef = useRef(null)
  const docInputRef = useRef(null)

  // Cleanup preview object URLs on unmount
  useEffect(() => {
    return () => {
      pendingPhotos.forEach((p) => URL.revokeObjectURL(p.preview))
    }
  }, [pendingPhotos])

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

  const handlePhotoInput = (e) => {
    const files = Array.from(e.target.files || [])
    const entries = files.map((file) => ({ file, preview: URL.createObjectURL(file) }))
    setPendingPhotos((prev) => [...prev, ...entries])
    e.target.value = ''
  }

  const handleDocInput = (e) => {
    const files = Array.from(e.target.files || [])
    setPendingDocs((prev) => [...prev, ...files.map((file) => ({ file }))])
    e.target.value = ''
  }

  const removePendingPhoto = (idx) => {
    setPendingPhotos((prev) => {
      URL.revokeObjectURL(prev[idx].preview)
      return prev.filter((_, i) => i !== idx)
    })
  }

  const removePendingDoc = (idx) => {
    setPendingDocs((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const payload = {
      ...form,
      purchase_year: form.purchase_year ? Number(form.purchase_year) : null,
      instrument_type_id: form.instrument_type_id || null,
      assigned_member_id: assignType === 'member' ? (form.assigned_member_id || null) : null,
      assigned_custom_name: assignType === 'custom' ? (form.assigned_custom_name || null) : null,
      custom_attributes: form.custom_attributes.filter((a) => a.label.trim()),
    }
    onSave(payload, pendingPhotos.map((p) => p.file), pendingDocs.map((d) => d.file))
  }

  const existingPhotos = (instrument?.files || []).filter((f) => f.type === 'photo')
  const existingDocs = (instrument?.files || []).filter((f) => f.type === 'file')

  return (
    <div className="invm-overlay" role="dialog" aria-modal="true">
      <div className="invm-modal">
        <div className="invm-header">
          <div className="invm-header-title">
            <div className="invm-header-icon"><IconNote aria-hidden /></div>
            <div>
              <h2 className="invm-title">
                {instrument ? t('inventoryPage.editInstrument') : t('inventoryPage.addInstrument')}
              </h2>
            </div>
          </div>
          <button type="button" className="invm-close" onClick={onClose} aria-label={t('common.close')}>
            <IconClose />
          </button>
        </div>

        <form className="invm-body" onSubmit={handleSubmit}>
          {error && <div className="invm-error">{error}</div>}

          {/* ── Basic fields ── */}
          <div className="invm-section-title">{t('inventoryPage.sectionBasic')}</div>

          <div className="invm-row invm-row--2">
            <div className="invm-field">
              <label className="invm-label">{t('inventoryPage.fieldName')} <span className="invm-required">*</span></label>
              <input className="invm-input" type="text" value={form.name} onChange={(e) => set('name', e.target.value)}
                placeholder={t('inventoryPage.fieldNamePlaceholder')} required autoFocus />
            </div>
            <div className="invm-field">
              <label className="invm-label">{t('inventoryPage.fieldType')}</label>
              <select className="invm-select" value={form.instrument_type_id} onChange={(e) => set('instrument_type_id', e.target.value)}>
                <option value="">{t('inventoryPage.fieldTypePlaceholder')}</option>
                {instrumentTypes.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
              </select>
            </div>
          </div>

          <div className="invm-row invm-row--2">
            <div className="invm-field">
              <label className="invm-label">{t('inventoryPage.fieldBrand')}</label>
              <input className="invm-input" type="text" value={form.brand} onChange={(e) => set('brand', e.target.value)} placeholder={t('inventoryPage.fieldBrandPlaceholder')} />
            </div>
            <div className="invm-field">
              <label className="invm-label">{t('inventoryPage.fieldNumber')}</label>
              <input className="invm-input" type="text" value={form.number} onChange={(e) => set('number', e.target.value)} placeholder={t('inventoryPage.fieldNumberPlaceholder')} />
            </div>
          </div>

          <div className="invm-row invm-row--2">
            <div className="invm-field">
              <label className="invm-label">{t('inventoryPage.fieldSerialNumber')}</label>
              <input className="invm-input" type="text" value={form.serial_number} onChange={(e) => set('serial_number', e.target.value)} placeholder={t('inventoryPage.fieldSerialNumberPlaceholder')} />
            </div>
            <div className="invm-field">
              <label className="invm-label">{t('inventoryPage.fieldPurchaseYear')}</label>
              <input className="invm-input" type="number" min="1800" max="2100" value={form.purchase_year} onChange={(e) => set('purchase_year', e.target.value)} placeholder="Ej: 2020" />
            </div>
          </div>

          <div className="invm-field">
            <label className="invm-label">{t('inventoryPage.fieldDescription')}</label>
            <textarea className="invm-textarea" rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder={t('inventoryPage.fieldDescriptionPlaceholder')} />
          </div>

          {/* ── Assignment ── */}
          <div className="invm-section-title">{t('inventoryPage.sectionAssignment')}</div>
          <div className="invm-assign-tabs">
            {['none', 'member', 'custom'].map((opt) => (
              <button key={opt} type="button"
                className={`invm-assign-tab ${assignType === opt ? 'is-active' : ''}`}
                onClick={() => setAssignType(opt)}>
                {t(`inventoryPage.assignType${opt.charAt(0).toUpperCase() + opt.slice(1)}`)}
              </button>
            ))}
          </div>
          {assignType === 'member' && (
            <div className="invm-field">
              <label className="invm-label">{t('inventoryPage.fieldMember')}</label>
              <select className="invm-select" value={form.assigned_member_id} onChange={(e) => set('assigned_member_id', e.target.value)}>
                <option value="">{t('inventoryPage.fieldMemberPlaceholder')}</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
          )}
          {assignType === 'custom' && (
            <div className="invm-field">
              <label className="invm-label">{t('inventoryPage.fieldCustomName')}</label>
              <input className="invm-input" type="text" value={form.assigned_custom_name} onChange={(e) => set('assigned_custom_name', e.target.value)} placeholder={t('inventoryPage.fieldCustomNamePlaceholder')} />
            </div>
          )}

          {/* ── Photos ── */}
          <div className="invm-section-title">{t('inventoryPage.sectionPhotos')}</div>
          <div className="invm-files-grid">
            {/* Existing uploaded photos */}
            {existingPhotos.map((f) => (
              <div key={f.id} className="invm-file-thumb">
                <img src={getStorageUrl(f.url)} alt={f.original_name} className="invm-file-thumb-img" />
                {onDeleteFile && (
                  <button type="button" className="invm-file-thumb-del" onClick={() => onDeleteFile(f.id)} title={t('inventoryPage.deleteFile')}>
                    <IconTrash />
                  </button>
                )}
                <span className="invm-file-thumb-label">{t('inventoryPage.uploaded')}</span>
              </div>
            ))}
            {/* Pending photos (preview) */}
            {pendingPhotos.map((p, idx) => (
              <div key={idx} className="invm-file-thumb invm-file-thumb--pending">
                <img src={p.preview} alt={p.file.name} className="invm-file-thumb-img" />
                <button type="button" className="invm-file-thumb-del" onClick={() => removePendingPhoto(idx)}>
                  <IconClose />
                </button>
                <span className="invm-file-thumb-label invm-file-thumb-label--pending">{t('inventoryPage.pending')}</span>
              </div>
            ))}
            {/* Add photo button */}
            <button type="button" className="invm-file-add" onClick={() => photoInputRef.current?.click()} disabled={loading}>
              <IconPhoto aria-hidden />
              <span>{t('inventoryPage.addPhoto')}</span>
            </button>
            <input ref={photoInputRef} type="file" accept="image/*" multiple hidden onChange={handlePhotoInput} />
          </div>

          {/* ── Documents ── */}
          <div className="invm-section-title">{t('inventoryPage.sectionDocs')}</div>
          <div className="invm-docs-list">
            {existingDocs.map((f) => (
              <div key={f.id} className="invm-doc-row">
                <IconPaperclip aria-hidden />
                <a href={getStorageUrl(f.url)} target="_blank" rel="noopener noreferrer" className="invm-doc-name">{f.original_name}</a>
                <IconDownload className="invm-doc-dl" aria-hidden />
                {onDeleteFile && (
                  <button type="button" className="invm-doc-del" onClick={() => onDeleteFile(f.id)} title={t('inventoryPage.deleteFile')}>
                    <IconTrash />
                  </button>
                )}
              </div>
            ))}
            {pendingDocs.map((d, idx) => (
              <div key={idx} className="invm-doc-row invm-doc-row--pending">
                <IconPaperclip aria-hidden />
                <span className="invm-doc-name">{d.file.name}</span>
                <button type="button" className="invm-doc-del" onClick={() => removePendingDoc(idx)}>
                  <IconClose />
                </button>
              </div>
            ))}
            <button type="button" className="invm-file-add invm-file-add--doc" onClick={() => docInputRef.current?.click()} disabled={loading}>
              <IconPaperclip aria-hidden />
              <span>{t('inventoryPage.addDoc')}</span>
            </button>
            <input ref={docInputRef} type="file" multiple hidden onChange={handleDocInput} />
          </div>

          {/* ── Custom attrs ── */}
          <div className="invm-section-title">{t('inventoryPage.sectionCustomAttrs')}</div>
          {form.custom_attributes.map((attr, i) => (
            <div key={i} className="invm-attr-row">
              <input className="invm-input invm-input--attr-label" type="text" placeholder={t('inventoryPage.attrLabel')} value={attr.label} onChange={(e) => updateAttr(i, 'label', e.target.value)} />
              <input className="invm-input invm-input--attr-value" type="text" placeholder={t('inventoryPage.attrValue')} value={attr.value} onChange={(e) => updateAttr(i, 'value', e.target.value)} />
              <button type="button" className="invm-attr-remove" onClick={() => removeAttr(i)}><IconTrash /></button>
            </div>
          ))}
          <button type="button" className="invm-add-attr-btn" onClick={addAttr}>
            <IconPlus /><span>{t('inventoryPage.addAttr')}</span>
          </button>

          <div className="invm-footer">
            <button type="button" className="invm-btn invm-btn--cancel" onClick={onClose} disabled={loading}>{t('common.cancel')}</button>
            <button type="submit" className="invm-btn invm-btn--save" disabled={loading}>
              {loading ? t('common.saving') : (instrument ? t('inventoryPage.updateInstrument') : t('inventoryPage.saveInstrument'))}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
