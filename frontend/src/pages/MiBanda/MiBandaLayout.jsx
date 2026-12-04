import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconMenu } from '../../components/icons'
import AppLoader from '../../components/AppLoader'
import LanguageSelector from '../../components/LanguageSelector/LanguageSelector'
import MemberSidebar from '../../components/Sidebar/MemberSidebar'
import { MEMBER_NAV } from '../../components/Sidebar/memberNav'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import NoBand from './NoBand'
import '../../layouts/AdminLayout/AdminLayout.scss'
import './MiBanda.scss'

/** Prefijo de ruta → clave de `myBand.headers` (de más específico a más general). */
const PAGE_HEADERS = [
  ['/mi-banda/actos/', 'event'],
  ['/mi-banda/actos', 'events'],
  ['/mi-banda/pagas', 'payouts'],
  ['/mi-banda/perfil', 'profile'],
]

function headerKeyFor(pathname) {
  return PAGE_HEADERS.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? 'home'
}

/** Área del músico: la misma estructura que el panel (barra lateral, cabecera y contenido). */
export default function MiBandaLayout() {
  const { t } = useTranslation()
  const location = useLocation()
  const navigationType = useNavigationType()
  const { user } = useAuth()
  const { currentAssociation, loading } = useAssociation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [message, setMessage] = useState(location.state?.message ?? '')
  const headerKey = headerKeyFor(location.pathname)

  // El mensaje de bienvenida (p. ej. «solicitud enviada») se muestra una vez.
  useEffect(() => {
    if (!message) return undefined
    const timer = setTimeout(() => setMessage(''), 6000)
    return () => clearTimeout(timer)
  }, [message])

  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [location.pathname, navigationType])

  useEffect(() => {
    if (!sidebarOpen) return undefined
    const onKey = (event) => event.key === 'Escape' && setSidebarOpen(false)
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [sidebarOpen])

  if (loading) return <AppLoader />

  const closeSidebar = () => setSidebarOpen(false)

  return (
    <div className="admin-layout mb-layout">
      <a href="#mb-content" className="mb-skip">{t('myBand.skipToContent')}</a>
      <div className={`admin-overlay ${sidebarOpen ? 'admin-overlay--visible' : ''}`} onClick={closeSidebar} aria-hidden />
      <MemberSidebar isOpen={sidebarOpen} onClose={closeSidebar} />

      <div className="admin-main">
        <header className="admin-header">
          <button
            type="button"
            className="admin-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label={t('nav.openMenu')}
            aria-expanded={sidebarOpen}
          >
            <IconMenu />
          </button>
          <div className="admin-page-title">
            <h1 className="admin-title">{t(`myBand.headers.${headerKey}.title`)}</h1>
            <p className="admin-desc">{currentAssociation?.name ?? t(`myBand.headers.${headerKey}.desc`)}</p>
          </div>
          <div className="admin-header-actions">
            <LanguageSelector />
          </div>
        </header>

        <main id="mb-content" className="admin-content mb-main" tabIndex={-1}>
          {message && <div className="mb-flash" role="status">{message}</div>}
          {currentAssociation ? (
            <Suspense fallback={<div className="mb-skeleton"><div /><div /><div /></div>}>
              <Outlet />
            </Suspense>
          ) : (
            <NoBand user={user} onSent={setMessage} />
          )}
        </main>
      </div>

      {/* En el móvil la navegación principal va abajo, al alcance del pulgar. */}
      {currentAssociation && (
        <nav className="mb-bottom-nav" aria-label={t('myBand.nav.label')}>
          {MEMBER_NAV.map(({ path, end, labelKey, icon: Icon }) => (
            <NavLink key={path} to={path} end={end} className={({ isActive }) => `mb-bottom-item ${isActive ? 'is-active' : ''}`}>
              <Icon aria-hidden />
              <span>{t(labelKey)}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
