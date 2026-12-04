import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconCheck, IconChevronDown, IconGlobe, IconLogout, IconSettings } from '../icons'
import { MEMBER_NAV } from './memberNav'
import Logo from '../Logo'
import { useAuth } from '../../contexts/AuthContext'
import { useAssociation } from '../../contexts/AssociationContext'
import { canAccessPanel, roleLabelKey } from '../../utils/roles'
import { getStorageUrl } from '../../utils/storageUrl'
import { getInitials } from '../../utils/text'
import './Sidebar.scss'


function AssociationAvatar({ association, size = 'md' }) {
  const logoUrl = getStorageUrl(association?.logo)
  return (
    <span className={`sidebar-avatar sidebar-avatar--${size}`} aria-hidden>
      {logoUrl ? <img src={logoUrl} alt="" /> : getInitials(association?.name) || '·'}
    </span>
  )
}

/** Barra lateral del área del músico: misma estética que la del panel. */
export default function MemberSidebar({ isOpen = false, onClose }) {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const { associations, currentAssociation, setCurrentAssociation } = useAssociation()
  const navigate = useNavigate()
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const switcherRef = useRef(null)

  const canSwitch = associations.length > 1
  const hasPanel = associations.some(canAccessPanel)
  const publicUrl = currentAssociation?.public_events && currentAssociation?.public_slug
    ? `/agenda/${currentAssociation.public_slug}`
    : null

  useEffect(() => {
    if (!switcherOpen) return undefined
    const handlePointer = (event) => {
      if (!switcherRef.current?.contains(event.target)) setSwitcherOpen(false)
    }
    const handleKey = (event) => {
      if (event.key === 'Escape') setSwitcherOpen(false)
    }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [switcherOpen])

  const handleLogout = () => {
    logout()
    navigate('/auth')
  }

  return (
    <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`} aria-label={t('myBand.nav.label')}>
      <div className="sidebar-brand">
        <Link to="/mi-banda" onClick={onClose} aria-label="FlowBand">
          <Logo size={34} tone="light" />
        </Link>
      </div>

      {currentAssociation && (
        <div className="sidebar-association" ref={switcherRef}>
          <button
            type="button"
            className="sidebar-association-btn"
            onClick={() => canSwitch && setSwitcherOpen((open) => !open)}
            aria-haspopup={canSwitch ? 'listbox' : undefined}
            aria-expanded={canSwitch ? switcherOpen : undefined}
            title={canSwitch ? t('nav.changeAssociation') : undefined}
            data-static={!canSwitch || undefined}
          >
            <AssociationAvatar association={currentAssociation} />
            <span className="sidebar-association-text">
              <span className="sidebar-association-name">{currentAssociation.name}</span>
              <span className="sidebar-association-role">{t(roleLabelKey(currentAssociation.role))}</span>
            </span>
            {canSwitch && <IconChevronDown className="sidebar-association-chevron" />}
          </button>

          {switcherOpen && (
            <ul className="sidebar-association-list" role="listbox" aria-label={t('nav.changeAssociation')}>
              {associations.map((association) => {
                const selected = association.id === currentAssociation.id
                return (
                  <li key={association.id} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentAssociation(association)
                        setSwitcherOpen(false)
                      }}
                    >
                      <AssociationAvatar association={association} size="sm" />
                      <span>{association.name}</span>
                      {selected && <IconCheck />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      <nav className="sidebar-nav">
        {currentAssociation && (
          <div className="sidebar-section">
            <h2 className="sidebar-section-title">{t('myBand.nav.label')}</h2>
            {MEMBER_NAV.map(({ path, end, labelKey, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end={end}
                onClick={onClose}
                className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`}
              >
                <Icon className="sidebar-link-icon" />
                <span>{t(labelKey)}</span>
              </NavLink>
            ))}
          </div>
        )}

        {(publicUrl || hasPanel) && (
          <div className="sidebar-section">
            <h2 className="sidebar-section-title">{t('myBand.nav.more')}</h2>
            {publicUrl && (
              <a href={publicUrl} target="_blank" rel="noreferrer" className="sidebar-link" onClick={onClose}>
                <IconGlobe className="sidebar-link-icon" />
                <span>{t('myBand.nav.publicAgenda')}</span>
              </a>
            )}
            {hasPanel && (
              <Link to="/admin" className="sidebar-link" onClick={onClose}>
                <IconSettings className="sidebar-link-icon" />
                <span>{t('myBand.panel')}</span>
              </Link>
            )}
          </div>
        )}
      </nav>

      <div className="sidebar-user">
        <span className="sidebar-user-avatar" aria-hidden>
          {getInitials(user?.name) || '·'}
        </span>
        <Link to="/mi-banda/perfil" className="sidebar-user-text" onClick={onClose}>
          <span className="sidebar-user-name">{user?.name}</span>
          <span className="sidebar-user-email">{user?.email}</span>
        </Link>
        <button type="button" className="sidebar-logout" onClick={handleLogout} aria-label={t('nav.logout')} title={t('nav.logout')}>
          <IconLogout />
        </button>
      </div>
    </aside>
  )
}
