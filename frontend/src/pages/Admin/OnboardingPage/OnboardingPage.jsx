import { useState, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssociation } from '../../../contexts/AssociationContext'
import { IconPhoto } from '../../../components/icons'
import Logo from '../../../components/Logo'
import './OnboardingPage.scss'

export default function OnboardingPage() {
  const { t } = useTranslation()
  const { createAssociation } = useAssociation()
  const fileInputRef = useRef(null)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [location, setLocation] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [logo, setLogo] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await createAssociation({
        name: name.trim(),
        slug: slug.trim() || undefined,
        location: location.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        logo: logo || undefined,
      })
    } catch (err) {
      setError(err.message || t('onboarding.createError'))
    } finally {
      setLoading(false)
    }
  }

  const handleNameChange = (e) => {
    const v = e.target.value
    setName(v)
    if (!slug || slug === name.replace(/\s+/g, '-').replace(/[^a-z0-9-]/gi, '').toLowerCase()) {
      const s = v
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/gi, '')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase()
      setSlug(s)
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

  return (
    <div className="onboarding-page">
      <Logo size={40} className="onboarding-logo" />
      <div className="onboarding-card">
        <div className="onboarding-header">
          <h1>{t('onboarding.title')}</h1>
          <p>{t('onboarding.desc')}</p>
        </div>

        <form onSubmit={handleSubmit} className="onboarding-form">
          {error && <div className="onboarding-error">{error}</div>}

          <div className="onboarding-field onboarding-field--logo">
            <label htmlFor="logo">{t('onboarding.logoOptional')}</label>
            <div className="onboarding-logo-upload">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoChange}
                className="onboarding-logo-input"
                id="logo"
              />
              {logoPreview ? (
                <div className="onboarding-logo-preview">
                  <img src={logoPreview} alt={t('onboarding.logoPreview')} />
                  <button type="button" className="onboarding-logo-remove" onClick={removeLogo}>
                    {t('association.remove')}
                  </button>
                </div>
              ) : (
                <label htmlFor="logo" className="onboarding-logo-placeholder">
                  <IconPhoto />
                  <span>{t('association.uploadLogo')}</span>
                </label>
              )}
            </div>
          </div>

          <div className="onboarding-field">
            <label htmlFor="name">{t('onboarding.name')}</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={handleNameChange}
              placeholder={t('onboarding.namePlaceholder')}
              required
              autoFocus
            />
          </div>

          <div className="onboarding-field">
            <label htmlFor="slug">{t('onboarding.code')}</label>
            <input
              id="slug"
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder={t('home.joinPlaceholder')}
            />
            <span className="onboarding-hint">{t('association.codeHint')}</span>
          </div>

          <div className="onboarding-field">
            <label htmlFor="location">{t('association.location')}</label>
            <input
              id="location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={t('onboarding.locationPlaceholder')}
            />
          </div>

          <div className="onboarding-field">
            <label htmlFor="phone">{t('auth.phone')}</label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+34 600 000 000"
            />
          </div>

          <div className="onboarding-field">
            <label htmlFor="email">{t('association.contactEmail')}</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('onboarding.emailPlaceholder')}
            />
          </div>

          <button type="submit" className="onboarding-submit" disabled={loading || !name.trim()}>
            {loading ? t('association.creating') : t('association.createAssociation')}
          </button>
        </form>
      </div>
    </div>
  )
}
