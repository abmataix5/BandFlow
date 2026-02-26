import { useState, useRef } from 'react'
import { useAssociation } from '../../../contexts/AssociationContext'
import { HiPhotograph } from 'react-icons/hi'
import './OnboardingPage.scss'

export default function OnboardingPage() {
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
      setError(err.message || 'No se pudo crear la asociación. Inténtalo de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  const handleNameChange = (e) => {
    const v = e.target.value
    setName(v)
    if (!slug || slug === name.replace(/\s+/g, '-').replace(/[^a-z0-9\-]/gi, '').toLowerCase()) {
      const s = v
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9\-]/gi, '')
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
        setError('El logo debe ser una imagen (JPG, PNG, etc.)')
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
      <div className="onboarding-card">
        <div className="onboarding-header">
          <h1>Crear tu asociación</h1>
          <p>Completa los datos de tu asociación para empezar a gestionar miembros, eventos y finanzas.</p>
        </div>

        <form onSubmit={handleSubmit} className="onboarding-form">
          {error && <div className="onboarding-error">{error}</div>}

          <div className="onboarding-field onboarding-field--logo">
            <label>Logo (opcional)</label>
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
                  <img src={logoPreview} alt="Vista previa del logo" />
                  <button type="button" className="onboarding-logo-remove" onClick={removeLogo}>
                    Quitar
                  </button>
                </div>
              ) : (
                <label htmlFor="logo" className="onboarding-logo-placeholder">
                  <HiPhotograph />
                  <span>Subir logo</span>
                </label>
              )}
            </div>
          </div>

          <div className="onboarding-field">
            <label htmlFor="name">Nombre de la asociación</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={handleNameChange}
              placeholder="Ej: Banda Municipal de Valencia"
              required
              autoFocus
            />
          </div>

          <div className="onboarding-field">
            <label htmlFor="slug">Código de la asociación</label>
            <input
              id="slug"
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="ej: banda-municipal-valencia"
            />
            <span className="onboarding-hint">Solo minúsculas, números y guiones. Compártelo para que otros puedan unirse.</span>
          </div>

          <div className="onboarding-field">
            <label htmlFor="location">Ubicación</label>
            <input
              id="location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ej: Valencia, España"
            />
          </div>

          <div className="onboarding-field">
            <label htmlFor="phone">Teléfono</label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+34 600 000 000"
            />
          </div>

          <div className="onboarding-field">
            <label htmlFor="email">Email de contacto</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="contacto@asociacion.com"
            />
          </div>

          <button type="submit" className="onboarding-submit" disabled={loading || !name.trim()}>
            {loading ? 'Creando...' : 'Crear asociación'}
          </button>
        </form>
      </div>
    </div>
  )
}
