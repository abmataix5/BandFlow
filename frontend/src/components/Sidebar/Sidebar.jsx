import { useState, useRef, useEffect } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  IconBank,
  IconBox,
  IconBuilding,
  IconCheck,
  IconCheckCircle,
  IconChevronDown,
  IconClipboard,
  IconContract,
  IconCash,
  IconDocument,
  IconEuro,
  IconHome,
  IconList,
  IconLogout,
  IconMusicBook,
  IconParade,
  IconPulse,
  IconScore,
  IconSettings,
  IconTag,
  IconTrumpet,
  IconUsers,
} from '../icons'
import Logo from '../Logo'
import { useAuth } from '../../contexts/AuthContext'
import { useAssociation } from '../../contexts/AssociationContext'
import { getStorageUrl } from '../../utils/storageUrl'
import { getInitials } from '../../utils/text'
import { canHandleTreasury, canManage, roleLabelKey } from '../../utils/roles'
import './Sidebar.scss'

// `access`: 'manage' (propietario y admin) o 'treasury' (además, tesorero).
const NAV_SECTIONS = [
  {
    labelKey: 'nav.groupBand',
    access: 'manage',
    items: [
      { path: '/admin', end: true, labelKey: 'nav.home', icon: IconHome },
      { path: '/admin/miembros', labelKey: 'nav.members', icon: IconUsers },
      { path: '/admin/solicitudes', labelKey: 'nav.requests', icon: IconClipboard },
    ],
  },
  {
    labelKey: 'nav.events',
    access: 'manage',
    items: [
      { path: '/admin/eventos/calle', labelKey: 'nav.eventsCalle', icon: IconParade },
      { path: '/admin/eventos/conciertos-ensayos', labelKey: 'nav.eventsConciertosEnsayos', icon: IconScore },
      { path: '/admin/asistencia', labelKey: 'nav.attendance', icon: IconCheckCircle },
    ],
  },
  {
    labelKey: 'nav.repertoire',
    access: 'manage',
    items: [
      { path: '/admin/repertorio', end: true, labelKey: 'nav.repertoireWorks', icon: IconMusicBook },
      { path: '/admin/repertorio/programas', labelKey: 'nav.repertoirePrograms', icon: IconList },
    ],
  },
  {
    labelKey: 'nav.contracting',
    access: 'manage',
    items: [
      { path: '/admin/contratacion', labelKey: 'nav.quotes', icon: IconContract },
      { path: '/admin/contratacion/clientes', labelKey: 'nav.clients', icon: IconBuilding },
    ],
  },
  {
    labelKey: 'nav.inventory',
    access: 'manage',
    items: [
      { path: '/admin/inventario/instrumentos', labelKey: 'nav.inventoryInstruments', icon: IconTrumpet },
      { path: '/admin/inventario/categorias', labelKey: 'nav.inventoryCategories', icon: IconTag },
    ],
  },
  {
    labelKey: 'nav.groupTreasury',
    access: 'treasury',
    items: [
      { path: '/admin/finanzas', end: true, labelKey: 'nav.treasurySummary', icon: IconPulse },
      { path: '/admin/finanzas/cobros', labelKey: 'nav.collections', icon: IconEuro },
      { path: '/admin/finanzas/pagas', labelKey: 'nav.payouts', icon: IconCash },
      { path: '/admin/finanzas/movimientos', labelKey: 'nav.movements', icon: IconDocument },
      { path: '/admin/finanzas/socios', labelKey: 'nav.socios', icon: IconUsers },
      { path: '/admin/finanzas/remesas', labelKey: 'nav.remesas', icon: IconBank },
    ],
  },
  {
    labelKey: 'nav.groupManage',
    access: 'manage',
    items: [
      { path: '/admin/configuracion', labelKey: 'nav.settings', icon: IconSettings },
    ],
  },
]

function AssociationAvatar({ association, size = 'md' }) {
  const logoUrl = getStorageUrl(association?.logo)

  return (
    <span className={`sidebar-avatar sidebar-avatar--${size}`} aria-hidden>
      {logoUrl ? <img src={logoUrl} alt="" /> : getInitials(association?.name) || <IconBox />}
    </span>
  )
}

export default function Sidebar({ isOpen = false, onClose }) {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const { currentAssociation, adminAssociations, setCurrentAssociation } = useAssociation()
  const navigate = useNavigate()
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const switcherRef = useRef(null)

  const canSwitch = adminAssociations.length > 1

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

  const selectAssociation = (association) => {
    setCurrentAssociation(association)
    setSwitcherOpen(false)
  }

  return (
    <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`} aria-label={t('nav.adminPanel')}>
      <div className="sidebar-brand">
        <Link to="/admin" onClick={onClose} aria-label="FlowBand">
          <Logo size={34} tone="light" />
        </Link>
      </div>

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
            <span className="sidebar-association-name">{currentAssociation?.name}</span>
            <span className="sidebar-association-role">{t(roleLabelKey(currentAssociation?.role))}</span>
          </span>
          {canSwitch && <IconChevronDown className="sidebar-association-chevron" />}
        </button>

        {switcherOpen && (
          <ul className="sidebar-association-list" role="listbox" aria-label={t('nav.changeAssociation')}>
            {adminAssociations.map((association) => {
              const selected = association.id === currentAssociation?.id
              return (
                <li key={association.id} role="option" aria-selected={selected}>
                  <button type="button" onClick={() => selectAssociation(association)}>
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

      <nav className="sidebar-nav">
        {NAV_SECTIONS.filter((section) => (section.access === 'manage' ? canManage(currentAssociation) : canHandleTreasury(currentAssociation))).map((section) => (
          <div key={section.labelKey} className="sidebar-section">
            <h2 className="sidebar-section-title">{t(section.labelKey)}</h2>
            {section.items.map(({ path, end, labelKey, icon: Icon }) => (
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
        ))}
      </nav>

      <div className="sidebar-user">
        <span className="sidebar-user-avatar" aria-hidden>
          {getInitials(user?.name) || '·'}
        </span>
        <Link to="/mi-banda" className="sidebar-user-text" onClick={onClose} title={t('myBand.goToMyArea')}>
          <span className="sidebar-user-name">{user?.name}</span>
          <span className="sidebar-user-email">{t('myBand.myAreaShort')}</span>
        </Link>
        <button
          type="button"
          className="sidebar-logout"
          onClick={handleLogout}
          aria-label={t('nav.logout')}
          title={t('nav.logout')}
        >
          <IconLogout />
        </button>
      </div>
    </aside>
  )
}
