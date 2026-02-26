import { NavLink } from 'react-router-dom'
import {
  HiUserGroup,
  HiCalendar,
  HiCurrencyDollar,
  HiCube,
  HiCog,
  HiClipboardList,
} from 'react-icons/hi'
import './Sidebar.scss'

const menuItems = [
  { path: '/admin/miembros', label: 'Miembros', icon: HiUserGroup },
  { path: '/admin/eventos', label: 'Eventos', icon: HiCalendar },
  { path: '/admin/solicitudes', label: 'Solicitudes de entrada', icon: HiClipboardList },
  { path: '/admin/cuentas', label: 'Finanzas', icon: HiCurrencyDollar },
  { path: '/admin/inventario', label: 'Inventario', icon: HiCube },
  { path: '/admin/configuracion', label: 'Configuración', icon: HiCog },
]

export default function Sidebar({ isOpen = false, onClose }) {
  return (
    <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}>
      <div className="sidebar-header">
        <NavLink to="/admin" className="sidebar-logo">
          FlowBand
        </NavLink>
      </div>
      <nav className="sidebar-nav">
        {menuItems.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            onClick={onClose}
            className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`}
          >
            <Icon className="sidebar-link-icon" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
