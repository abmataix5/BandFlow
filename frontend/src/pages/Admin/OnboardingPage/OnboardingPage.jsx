import { useState } from 'react'
import { useAssociation } from '../../../contexts/AssociationContext'
import './OnboardingPage.scss'

export default function OnboardingPage() {
  const { createAssociation } = useAssociation()
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await createAssociation(name.trim(), slug.trim() || undefined)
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

  return (
    <div className="onboarding-page">
      <div className="onboarding-card">
        <div className="onboarding-header">
          <h1>Crear tu asociación</h1>
          <p>Así podrás gestionar miembros, eventos, finanzas y más.</p>
        </div>

        <form onSubmit={handleSubmit} className="onboarding-form">
          {error && <div className="onboarding-error">{error}</div>}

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

          <button type="submit" className="onboarding-submit" disabled={loading || !name.trim()}>
            {loading ? 'Creando...' : 'Crear asociación'}
          </button>
        </form>
      </div>
    </div>
  )
}
