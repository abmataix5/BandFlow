import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { HiGlobe } from 'react-icons/hi'
import { languages } from '../../i18n/i18n'
import './LanguageSelector.scss'

export default function LanguageSelector() {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [open])

  const currentLang = languages.find((l) => l.code === i18n.language) || languages[0]

  return (
    <div ref={containerRef} className="language-selector">
      <button
        type="button"
        className="language-selector-btn"
        onClick={() => setOpen((o) => !o)}
        aria-label={currentLang.label}
        aria-expanded={open}
        aria-haspopup="listbox"
        title={currentLang.label}
      >
        <HiGlobe />
        <span className="language-selector-current">{currentLang.code.toUpperCase()}</span>
      </button>
      {open && (
        <>
          <div className="language-selector-backdrop" onClick={() => setOpen(false)} aria-hidden />
          <ul className="language-selector-list" role="listbox" aria-label={t('language.label')}>
            {languages.map((lang) => (
              <li key={lang.code} role="option">
                <button
                  type="button"
                  className={`language-selector-item ${i18n.language === lang.code ? 'language-selector-item--active' : ''}`}
                  onClick={() => {
                    i18n.changeLanguage(lang.code)
                    setOpen(false)
                  }}
                >
                  {lang.label}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
