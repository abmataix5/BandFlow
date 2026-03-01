import { useState, useEffect } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { HiMenu, HiX, HiChevronDown, HiLogout } from 'react-icons/hi'
import { useAuth } from '../../contexts/AuthContext'
import { useAssociation } from '../../contexts/AssociationContext'
import Sidebar from '../../components/Sidebar'
import Notifications from '../../components/Notifications'
import LanguageSelector from '../../components/LanguageSelector/LanguageSelector'
import './AdminLayout.scss'

const PAGE_HEADER_KEYS = {
  '/admin': 'dashboard',
  '/admin/miembros': 'members',
  '/admin/eventos': 'events',
  '/admin/eventos/calle': 'eventsCalle',
  '/admin/eventos/conciertos-ensayos': 'eventsConciertosEnsayos',
  '/admin/solicitudes': 'requests',
  '/admin/cuentas': 'finances',
  '/admin/inventario': 'inventory',
  '/admin/configuracion': 'settings',
}

export default function AdminLayout() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const { currentAssociation, adminAssociations, setCurrentAssociation } = useAssociation()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const headerKey = PAGE_HEADER_KEYS[location.pathname]
    || (location.pathname.startsWith('/admin/eventos/calle') ? 'eventsCalle'
    : location.pathname.startsWith('/admin/eventos/conciertos-ensayos') ? 'eventsConciertosEnsayos'
    : location.pathname.startsWith('/admin/eventos') ? 'events'
    : 'dashboard')
  const pageTitle = t(`pageHeaders.${headerKey}.title`)
  const pageDesc = t(`pageHeaders.${headerKey}.desc`)
  const [associationDropdownOpen, setAssociationDropdownOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/auth')
  }

  const toggleSidebar = () => setSidebarOpen((prev) => !prev)
  const closeSidebar = () => setSidebarOpen(false)

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') closeSidebar()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [])

  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [sidebarOpen])

  return (
    <div className="admin-layout">
      <button
        type="button"
        className="admin-menu-btn"
        onClick={toggleSidebar}
        aria-label="Abrir menú"
      >
        {sidebarOpen ? <HiX /> : <HiMenu />}
      </button>
      <div
        className={`admin-overlay ${sidebarOpen ? 'admin-overlay--visible' : ''}`}
        onClick={closeSidebar}
        role="button"
        tabIndex={-1}
        aria-label="Cerrar menú"
      />
      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />
      <div className="admin-main">
        <header className="admin-header">
          <div className="admin-header-left">
            <div className="admin-page-title">
              <h2 className="admin-title">{pageTitle}</h2>
              <p className="admin-desc">{pageDesc}</p>
            </div>
            {adminAssociations.length > 1 && (
              <div className="admin-association-select">
                <button
                  type="button"
                  className="admin-association-btn"
                  onClick={() => setAssociationDropdownOpen((o) => !o)}
                  aria-expanded={associationDropdownOpen}
                  aria-haspopup="listbox"
                >
                  <HiChevronDown />
                </button>
                {associationDropdownOpen && (
                  <>
                    <div
                      className="admin-association-backdrop"
                      onClick={() => setAssociationDropdownOpen(false)}
                      aria-hidden
                    />
                    <ul
                      className="admin-association-list"
                      role="listbox"
                      aria-label="Cambiar asociación"
                    >
                      {adminAssociations.map((a) => (
                        <li key={a.id} role="option">
                          <button
                            type="button"
                            className={`admin-association-item ${currentAssociation?.id === a.id ? 'admin-association-item--active' : ''}`}
                            onClick={() => {
                              setCurrentAssociation(a)
                              setAssociationDropdownOpen(false)
                            }}
                          >
                            {a.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="admin-header-divider" aria-hidden />
          <div className="admin-user">
            <Notifications />
            <span className="admin-email">{user?.email}</span>
            <LanguageSelector />
            <button onClick={handleLogout} className="admin-logout" aria-label={t('nav.logout')} title={t('nav.logout')}>
              <HiLogout />
            </button>
          </div>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
