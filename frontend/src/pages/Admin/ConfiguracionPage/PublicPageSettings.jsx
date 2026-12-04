import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconCheck, IconCopy, IconGlobe, IconLink } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const toSlug = (value) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-/, '')

/**
 * Página pública de actos: una dirección propia (/agenda/{slug}) con la agenda
 * y quién va a cada acto. Nunca muestra importes, cobros ni pagas.
 */
export default function PublicPageSettings() {
  const { t } = useTranslation()
  const { currentAssociation, updateAssociation } = useAssociation()
  const enabled = Boolean(currentAssociation?.public_events)
  const savedSlug = currentAssociation?.public_slug || ''
  const [slug, setSlug] = useState(savedSlug || currentAssociation?.slug || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const publicUrl = savedSlug ? `${origin}/agenda/${savedSlug}` : ''
  const slugValid = SLUG_PATTERN.test(slug) && slug.length >= 3
  const slugChanged = slug !== savedSlug

  const save = async (fields) => {
    setSaving(true)
    setError('')
    try {
      await updateAssociation(currentAssociation.id, fields)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const toggle = () => save(enabled ? { public_events: '0' } : { public_events: '1', public_slug: slugValid ? slug : undefined })

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Sin permiso de portapapeles: el enlace sigue visible para copiarlo a mano.
    }
  }

  return (
    <section className="configuracion-public" aria-labelledby="config-public-title">
      <div className="configuracion-public-head">
        <div className="configuracion-section-icon configuracion-section-icon--invite">
          <IconGlobe />
        </div>
        <div className="configuracion-public-text">
          <h2 id="config-public-title">{t('association.publicTitle')}</h2>
          <p>{t('association.publicDesc')}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          className={`configuracion-switch ${enabled ? 'is-on' : ''}`}
          onClick={toggle}
          disabled={saving}
        >
          <span className="configuracion-switch-track" aria-hidden><span /></span>
          <span>{enabled ? t('association.publicOn') : t('association.publicOff')}</span>
        </button>
      </div>

      <form
        className="configuracion-public-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (slugValid && slugChanged) save({ public_slug: slug })
        }}
      >
        <label htmlFor="config-public-slug">{t('association.publicAddress')}</label>
        <div className="configuracion-public-input">
          <span className="configuracion-public-prefix">{origin.replace(/^https?:\/\//, '')}/agenda/</span>
          <input
            id="config-public-slug"
            value={slug}
            onChange={(e) => setSlug(toSlug(e.target.value))}
            maxLength={80}
            spellCheck={false}
            autoComplete="off"
            aria-describedby="config-public-hint"
            aria-invalid={slug !== '' && !slugValid}
          />
          <button type="submit" className="fb-btn fb-btn--primary fb-btn--sm" disabled={!slugValid || !slugChanged || saving}>
            {saving ? t('common.saving') : t('common.save')}
          </button>
        </div>
        <p id="config-public-hint" className="configuracion-public-hint">{t('association.publicSlugHint')}</p>
        {error && <p className="configuracion-public-error" role="alert">{error}</p>}
      </form>

      {enabled && publicUrl && (
        <div className="configuracion-public-link">
          <IconLink aria-hidden />
          <a href={publicUrl} target="_blank" rel="noreferrer">{publicUrl}</a>
          <button type="button" className="fb-btn fb-btn--secondary fb-btn--sm" onClick={copy}>
            {copied ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />}
            {copied ? t('common.copied') : t('common.copy')}
          </button>
        </div>
      )}

      <p className="configuracion-public-privacy">{t('association.publicPrivacy')}</p>
    </section>
  )
}
