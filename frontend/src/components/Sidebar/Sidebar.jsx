import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  HiUserGroup,
  HiCalendar,
  HiCurrencyDollar,
  HiCube,
  HiCog,
  HiClipboardList,
  HiChevronDown,
  HiMusicNote,
  HiLocationMarker,
  HiTag,
} from 'react-icons/hi'
import { useAssociation } from '../../contexts/AssociationContext'
import { getStorageUrl } from '../../utils/storageUrl'
import './Sidebar.scss'

const menuPaths = [
  { path: '/admin/miembros', labelKey: 'nav.members', icon: HiUserGroup },
  {
    labelKey: 'nav.events',
    icon: HiCalendar,
    groupKey: 'events',
    children: [
      { path: '/admin/eventos/calle', labelKey: 'nav.eventsCalle', icon: HiLocationMarker },
      { path: '/admin/eventos/conciertos-ensayos', labelKey: 'nav.eventsConciertosEnsayos', icon: HiMusicNote },
    ],
  },
  { path: '/admin/solicitudes', labelKey: 'nav.requests', icon: HiClipboardList },
  { path: '/admin/cuentas', labelKey: 'nav.finances', icon: HiCurrencyDollar },
  {
    labelKey: 'nav.inventory',
    icon: HiCube,
    groupKey: 'inventory',
    children: [
      { path: '/admin/inventario/instrumentos', labelKey: 'nav.inventoryInstruments', icon: HiMusicNote },
      { path: '/admin/inventario/categorias', labelKey: 'nav.inventoryCategories', icon: HiTag },
    ],
  },
  { path: '/admin/configuracion', labelKey: 'nav.settings', icon: HiCog },
]

export default function Sidebar({ isOpen = false, onClose }) {
  const { t } = useTranslation()
  const { currentAssociation } = useAssociation()
  const location = useLocation()
  const [openGroups, setOpenGroups] = useState(() => {
    const initial = {}
    menuPaths.forEach((item) => {
      if (item.groupKey) {
        initial[item.groupKey] = item.children.some(
          (c) => location.pathname === c.path || location.pathname.startsWith(c.path + '/')
        )
      }
    })
    return initial
  })

  const toggleGroup = (groupKey) =>
    setOpenGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }))

  const logoUrl = currentAssociation?.logo ? getStorageUrl(currentAssociation.logo) : null

  return (
    <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}>
      <div className="sidebar-header">
        <NavLink to="/admin" className="sidebar-logo" title="FlowBand">
          {logoUrl ? (
            <img src={logoUrl} alt={currentAssociation?.name || 'Logo'} className="sidebar-logo-img" />
          ) : (
            <>
              <span className="sidebar-logo-text sidebar-logo-text--short">FB</span>
              <span className="sidebar-logo-text sidebar-logo-text--full">FlowBand</span>
            </>
          )}
        </NavLink>
        {currentAssociation?.name && (
          <span className="sidebar-association-name">{currentAssociation.name}</span>
        )}
      </div>
      <nav className="sidebar-nav">
        {menuPaths.map((item) => {
          if (item.children) {
            const isOpen = openGroups[item.groupKey] ?? false
            const isActive = item.children.some(
              (c) => location.pathname === c.path || location.pathname.startsWith(c.path + '/')
            )
            return (
              <div key={item.labelKey} className="sidebar-group">
                <button
                  type="button"
                  className={`sidebar-group-btn ${isActive ? 'sidebar-group-btn--active' : ''} ${isOpen ? 'sidebar-group-btn--open' : ''}`}
                  onClick={() => toggleGroup(item.groupKey)}
                  aria-expanded={isOpen}
                >
                  <item.icon className="sidebar-link-icon" />
                  <span>{t(item.labelKey)}</span>
                  <HiChevronDown className="sidebar-group-chevron" aria-hidden />
                </button>
                <div className={`sidebar-submenu ${isOpen ? 'sidebar-submenu--open' : ''}`}>
                  {item.children.map((child) => (
                    <NavLink
                      key={child.path}
                      to={child.path}
                      onClick={onClose}
                      className={({ isActive: active }) => `sidebar-sublink ${active ? 'sidebar-sublink--active' : ''}`}
                    >
                      <child.icon className="sidebar-sublink-icon" />
                      <span>{t(child.labelKey)}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            )
          }
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`}
            >
              <item.icon className="sidebar-link-icon" />
              <span>{t(item.labelKey)}</span>
            </NavLink>
          )
        })}
      </nav>
    </aside>
  )
}
