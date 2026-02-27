import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  HiUserGroup,
  HiCalendar,
  HiCurrencyDollar,
  HiCube,
  HiCog,
  HiClipboardList,
} from 'react-icons/hi'
import { useAssociation } from '../../contexts/AssociationContext'
import { getStorageUrl } from '../../utils/storageUrl'
import './Sidebar.scss'

const menuPaths = [
  { path: '/admin/miembros', labelKey: 'nav.members', icon: HiUserGroup },
  { path: '/admin/eventos', labelKey: 'nav.events', icon: HiCalendar },
  { path: '/admin/solicitudes', labelKey: 'nav.requests', icon: HiClipboardList },
  { path: '/admin/cuentas', labelKey: 'nav.finances', icon: HiCurrencyDollar },
  { path: '/admin/inventario', labelKey: 'nav.inventory', icon: HiCube },
  { path: '/admin/configuracion', labelKey: 'nav.settings', icon: HiCog },
]

export default function Sidebar({ isOpen = false, onClose }) {
  const { t } = useTranslation()
  const { currentAssociation } = useAssociation()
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
        {menuPaths.map(({ path, labelKey, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            onClick={onClose}
            className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`}
          >
            <Icon className="sidebar-link-icon" />
            <span>{t(labelKey)}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
