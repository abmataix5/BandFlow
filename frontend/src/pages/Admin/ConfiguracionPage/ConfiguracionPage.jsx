import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssociation } from '../../../contexts/AssociationContext'
import { getStorageUrl } from '../../../utils/storageUrl'
import { HiPhotograph } from 'react-icons/hi'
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
  const isAdmin = currentAssociation?.role === 'admin'

  const fileInputRef = useRef(null)
  const [name, setName] = useState('')
  const [formSlug, setFormSlug] = useState('')
  const [location, setLocation] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [logo, setLogo] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (currentAssociation) {
      setName(currentAssociation.name || '')
      setFormSlug(currentAssociation.slug || '')
      setLocation(currentAssociation.location || '')
      setPhone(currentAssociation.phone || '')
      setEmail(currentAssociation.email || '')
      setLogoPreview(null)
      setLogo(null)
    }
  }, [currentAssociation?.id])

  const handleNameChange = (e) => {
    const v = e.target.value
    setName(v)
    if (!formSlug || formSlug === slugify(currentAssociation?.name)) {
      setFormSlug(slugify(v))
    }
  }

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError(t('association.logoMustBeImage'))
        return
      }
      setLogo(file)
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

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      await updateAssociation(currentAssociation.id, {
        name: name.trim(),
        slug: formSlug.trim() || undefined,
        location: location.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        logo: logo || undefined,
      })
      setSuccess(t('association.updateSuccess'))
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

  return (
    <div className="configuracion-page">
      <h1>{t('settings.title')}</h1>
      <p className="configuracion-desc">{t('settings.desc')}</p>

      {isAdmin && currentAssociation && (
        <div className="configuracion-edit">
          <h2>{t('association.editData')}</h2>
          <form onSubmit={handleSubmit} className="configuracion-form">
            {error && <div className="configuracion-error">{error}</div>}
            {success && <div className="configuracion-success">{success}</div>}

            <div className="configuracion-field configuracion-field--logo">
              <label>{t('association.logo')}</label>
              <div className="configuracion-logo-upload">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  className="configuracion-logo-input"
                  id="config-logo"
                />
                {showLogoPreview ? (
                  <div className="configuracion-logo-preview">
                    <img src={logoPreview || currentLogoUrl} alt="Logo de la asociación" />
                    <button
                      type="button"
                      className="configuracion-logo-remove"
                      onClick={() => (logo ? removeLogo() : fileInputRef.current?.click())}
                    >
                      {logo ? t('association.remove') : t('association.change')}
                    </button>
                  </div>
                ) : (
                  <label htmlFor="config-logo" className="configuracion-logo-placeholder">
                    <HiPhotograph />
                    <span>{t('association.uploadLogo')}</span>
                  </label>
                )}
              </div>
            </div>

            <div className="configuracion-field">
              <label htmlFor="config-name">{t('association.name')}</label>
              <input
                id="config-name"
                type="text"
                value={name}
                onChange={handleNameChange}
                placeholder={t('placeholders.associationName')}
                required
              />
            </div>

            <div className="configuracion-field">
              <label htmlFor="config-slug">{t('association.code')}</label>
              <input
                id="config-slug"
                type="text"
                value={formSlug}
                onChange={(e) => setFormSlug(e.target.value)}
                placeholder={t('placeholders.associationSlug')}
              />
              <span className="configuracion-hint">{t('association.codeHint')}</span>
            </div>

            <div className="configuracion-field">
              <label htmlFor="config-location">{t('association.location')}</label>
              <input
                id="config-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t('placeholders.location')}
              />
            </div>

            <div className="configuracion-field">
              <label htmlFor="config-phone">{t('auth.phone')}</label>
              <input
                id="config-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('placeholders.phone')}
              />
            </div>

            <div className="configuracion-field">
              <label htmlFor="config-email">{t('association.contactEmail')}</label>
              <input
                id="config-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('placeholders.email')}
              />
            </div>

            <button type="submit" className="configuracion-submit" disabled={loading || !name.trim()}>
              {loading ? t('association.saving') : t('association.saveChanges')}
            </button>
          </form>
        </div>
      )}

      {slug && (
        <div className="configuracion-invite">
          <h2>{t('association.inviteCode')}</h2>
          <p>{t('association.inviteCodeDesc')}</p>
          <div className="configuracion-invite-code">
            <code>{slug}</code>
          </div>
        </div>
      )}
    </div>
  )
}
