import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { IconCheck, IconGlobe } from '../icons'
import { languages } from '../../i18n/i18n'
import './LanguageSelector.scss'

export default function LanguageSelector() {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    const handlePointer = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    const handleKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const currentLang = languages.find((lang) => lang.code === i18n.language) || languages[0]

  const selectLanguage = (code) => {
    i18n.changeLanguage(code)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="language-selector">
      <button
        type="button"
        className="language-selector-btn"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-label={`${t('language.label')}: ${currentLang.label}`}
        aria-expanded={open}
        aria-haspopup="listbox"
        title={currentLang.label}
      >
        <IconGlobe />
        <span className="language-selector-current">{currentLang.code.toUpperCase()}</span>
      </button>
      {open && (
        <ul className="language-selector-list" role="listbox" aria-label={t('language.label')}>
          {languages.map((lang) => {
            const selected = i18n.language === lang.code
            return (
              <li key={lang.code} role="option" aria-selected={selected}>
                <button
                  type="button"
                  className={`language-selector-item ${selected ? 'language-selector-item--active' : ''}`}
                  onClick={() => selectLanguage(lang.code)}
                >
                  <span>{lang.label}</span>
                  {selected && <IconCheck />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
