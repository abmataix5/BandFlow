import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssociation } from '../../../contexts/AssociationContext'
import { getStorageUrl } from '../../../utils/storageUrl'
import {
  HiPhotograph,
  HiOfficeBuilding,
  HiTag,
  HiCode,
  HiCollection,
  HiCalendar,
  HiDocumentText,
  HiPhone,
  HiMail,
  HiGlobe,
  HiLocationMarker,
  HiHome,
  HiMap,
  HiHashtag,
  HiFlag,
  HiIdentification,
  HiShare,
  HiKey,
} from 'react-icons/hi'
import EditableField from '../../../components/EditableField/EditableField'
import './ConfiguracionPage.scss'

const slugify = (s) =>
  (s || '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\-]/gi, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()

export default function ConfiguracionPage() {
  const { t } = useTranslation()
  const { currentAssociation, updateAssociation } = useAssociation()
  const slug = currentAssociation?.slug
  const isAdmin = ['admin', 'owner'].includes(currentAssociation?.role)

  const fileInputRef = useRef(null)
  const [logo, setLogo] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    setLogo(null)
    setLogoPreview(null)
  }, [currentAssociation?.id])

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError(t('association.logoMustBeImage'))
        return
      }
      setLogo(file)
      setError('')
      const reader = new FileReader()
      reader.onload = () => setLogoPreview(reader.result)
      reader.readAsDataURL(file)
    } else {
      setLogo(null)
      setLogoPreview(null)
    }
  }

  const removeLogo = () => {
    setLogo(null)
    setLogoPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const saveField = async (field, value) => {
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      const payload = { [field]: value === '' ? undefined : value }
      if (field === 'slug' && value) payload.slug = slugify(value)
      await updateAssociation(currentAssociation.id, payload)
      setSuccess(t('association.updateSuccess'))
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err.message || t('association.updateError'))
      throw err
    } finally {
      setLoading(false)
    }
  }

  const saveLogo = async () => {
    if (!logo) return
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      await updateAssociation(currentAssociation.id, { logo })
      setSuccess(t('association.updateSuccess'))
      setTimeout(() => setSuccess(''), 3000)
      setLogo(null)
      setLogoPreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
    } catch (err) {
      setError(err.message || t('association.updateError'))
    } finally {
      setLoading(false)
    }
  }

  const currentLogoUrl = currentAssociation?.logo ? getStorageUrl(currentAssociation.logo) : null
  const showLogoPreview = logoPreview || (currentLogoUrl && !logo)
  const displayLogo = logoPreview || currentLogoUrl

  return (
    <div className="configuracion-page">
      {error && <div className="configuracion-message configuracion-message--error">{error}</div>}
      {success && <div className="configuracion-message configuracion-message--success">{success}</div>}

      {isAdmin && currentAssociation && (
        <>
          {/* Banner de perfil */}
          <div className="configuracion-profile-card">
            <div className="configuracion-profile-logo">
              {displayLogo ? (
                <img src={displayLogo} alt={currentAssociation.name} />
              ) : (
                <div className="configuracion-profile-logo-fallback">
                  <HiOfficeBuilding />
                </div>
              )}
              <button
                type="button"
                className="configuracion-profile-logo-btn"
                onClick={() => fileInputRef.current?.click()}
                title={t('association.change')}
              >
                <HiPhotograph />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoChange}
                className="configuracion-logo-input"
                id="config-logo"
              />
            </div>
            <div className="configuracion-profile-info">
              <h2 className="configuracion-profile-name">{currentAssociation.name}</h2>
              {currentAssociation.type && (
                <span className="configuracion-profile-type">{currentAssociation.type}</span>
              )}
              {currentAssociation.city && currentAssociation.country && (
                <span className="configuracion-profile-location">
                  <HiLocationMarker />
                  {currentAssociation.city}, {currentAssociation.country}
                </span>
              )}
            </div>
            {logo && (
              <div className="configuracion-profile-logo-actions">
                <button
                  type="button"
                  className="configuracion-logo-btn configuracion-logo-btn--primary"
                  onClick={saveLogo}
                  disabled={loading}
                >
                  {loading ? t('association.saving') : t('common.save')}
                </button>
                <button
                  type="button"
                  className="configuracion-logo-btn"
                  onClick={removeLogo}
                >
                  {t('association.remove')}
                </button>
              </div>
            )}
          </div>

          {/* Grid de secciones: 3 columnas iguales */}
          <div className="configuracion-grid">

            <section className="configuracion-section">
              <div className="configuracion-section-header">
                <div className="configuracion-section-icon configuracion-section-icon--identity">
                  <HiIdentification />
                </div>
                <h3 className="configuracion-section-title">{t('association.sectionIdentity')}</h3>
              </div>
              <div className="configuracion-fields">
                <EditableField
                  label={t('association.name')}
                  value={currentAssociation.name}
                  icon={HiTag}
                  onSave={(v) => saveField('name', v)}
                  placeholder={t('placeholders.associationName')}
                  required
                />
                <EditableField
                  label={t('association.code')}
                  value={currentAssociation.slug}
                  icon={HiCode}
                  onSave={(v) => saveField('slug', slugify(v) || v)}
                  placeholder={t('placeholders.associationSlug')}
                  hint={t('association.codeHint')}
                />
                <EditableField
                  label={t('association.type')}
                  value={currentAssociation.type}
                  icon={HiCollection}
                  onSave={(v) => saveField('type', v)}
                  placeholder={t('placeholders.type')}
                />
                <EditableField
                  label={t('association.yearBorn')}
                  value={currentAssociation.year_born ? String(currentAssociation.year_born) : ''}
                  icon={HiCalendar}
                  onSave={(v) => saveField('year_born', v?.trim() ? parseInt(v, 10) : null)}
                  placeholder={t('placeholders.yearBorn')}
                  type="number"
                />
                <EditableField
                  label={t('association.description')}
                  value={currentAssociation.description}
                  icon={HiDocumentText}
                  onSave={(v) => saveField('description', v)}
                  placeholder={t('placeholders.description')}
                  multiline
                />
              </div>
            </section>

            <section className="configuracion-section">
              <div className="configuracion-section-header">
                <div className="configuracion-section-icon configuracion-section-icon--contact">
                  <HiPhone />
                </div>
                <h3 className="configuracion-section-title">{t('association.sectionContact')}</h3>
              </div>
              <div className="configuracion-fields">
                <EditableField
                  label={t('auth.phone')}
                  value={currentAssociation.phone}
                  icon={HiPhone}
                  onSave={(v) => saveField('phone', v)}
                  placeholder={t('placeholders.phone')}
                  type="tel"
                />
                <EditableField
                  label={t('association.contactEmail')}
                  value={currentAssociation.email}
                  icon={HiMail}
                  onSave={(v) => saveField('email', v)}
                  placeholder={t('placeholders.email')}
                  type="email"
                />
                <EditableField
                  label={t('association.location')}
                  value={currentAssociation.location}
                  icon={HiGlobe}
                  onSave={(v) => saveField('location', v)}
                  placeholder={t('placeholders.location')}
                />
              </div>
            </section>

            <section className="configuracion-section">
              <div className="configuracion-section-header">
                <div className="configuracion-section-icon configuracion-section-icon--address">
                  <HiHome />
                </div>
                <h3 className="configuracion-section-title">{t('association.sectionAddress')}</h3>
              </div>
              <div className="configuracion-fields">
                <EditableField
                  label={t('association.addressLine1')}
                  value={currentAssociation.address_line_1}
                  icon={HiHome}
                  onSave={(v) => saveField('address_line_1', v)}
                  placeholder={t('placeholders.addressLine1')}
                />
                <EditableField
                  label={t('association.addressLine2')}
                  value={currentAssociation.address_line_2}
                  icon={HiMap}
                  onSave={(v) => saveField('address_line_2', v)}
                  placeholder={t('placeholders.addressLine2')}
                />
                <EditableField
                  label={t('association.city')}
                  value={currentAssociation.city}
                  icon={HiLocationMarker}
                  onSave={(v) => saveField('city', v)}
                  placeholder={t('placeholders.city')}
                />
                <EditableField
                  label={t('association.state')}
                  value={currentAssociation.state}
                  icon={HiFlag}
                  onSave={(v) => saveField('state', v)}
                  placeholder={t('placeholders.state')}
                />
                <EditableField
                  label={t('association.postalCode')}
                  value={currentAssociation.postal_code}
                  icon={HiHashtag}
                  onSave={(v) => saveField('postal_code', v)}
                  placeholder={t('placeholders.postalCode')}
                />
                <EditableField
                  label={t('association.country')}
                  value={currentAssociation.country}
                  icon={HiGlobe}
                  onSave={(v) => saveField('country', v)}
                  placeholder={t('placeholders.country')}
                />
              </div>
            </section>

          </div>

          {/* Código de invitación */}
          {slug && (
            <div className="configuracion-invite">
              <div className="configuracion-invite-left">
                <div className="configuracion-section-icon configuracion-section-icon--invite">
                  <HiShare />
                </div>
                <div>
                  <h2>{t('association.inviteCode')}</h2>
                  <p>{t('association.inviteCodeDesc')}</p>
                </div>
              </div>
              <div className="configuracion-invite-code">
                <HiKey />
                <code>{slug}</code>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
