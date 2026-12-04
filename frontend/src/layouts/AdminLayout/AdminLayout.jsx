import { useState, useEffect, Suspense } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconMenu } from '../../components/icons'
import Sidebar from '../../components/Sidebar'
import Notifications from '../../components/Notifications'
import Assistant from '../../components/Assistant'
import LanguageSelector from '../../components/LanguageSelector/LanguageSelector'
import AppLoader from '../../components/AppLoader'
import './AdminLayout.scss'

/** Prefijo de ruta → clave de `pageHeaders` (de más específico a más general). */
const PAGE_HEADERS = [
  ['/admin/miembros', 'members'],
  ['/admin/eventos/calle', 'eventsCalle'],
  ['/admin/eventos/conciertos-ensayos', 'eventsConciertosEnsayos'],
  ['/admin/asistencia', 'attendance'],
  ['/admin/contratacion/clientes', 'clients'],
  ['/admin/contratacion', 'quotes'],
  ['/admin/repertorio/programas', 'repertoirePrograms'],
  ['/admin/repertorio', 'repertoireWorks'],
  ['/admin/eventos', 'events'],
  ['/admin/solicitudes', 'requests'],
  ['/admin/finanzas/pagas', 'payouts'],
  ['/admin/finanzas/cobros', 'collections'],
  ['/admin/finanzas/socios', 'socios'],
  ['/admin/finanzas/remesas', 'remesas'],
  ['/admin/finanzas/movimientos', 'movements'],
  ['/admin/finanzas', 'treasury'],
  ['/admin/inventario', 'inventory'],
  ['/admin/configuracion', 'settings'],
]

function headerKeyFor(pathname) {
  return PAGE_HEADERS.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? 'dashboard'
}

export default function AdminLayout() {
  const { t } = useTranslation()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const headerKey = headerKeyFor(location.pathname)
  const navigationType = useNavigationType()

  // Cada página nueva empieza arriba. Al volver atrás (POP) no se toca: cada
  // listado recupera su propio scroll cuando termina de cargar.
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [location.pathname, navigationType])
  const closeSidebar = () => setSidebarOpen(false)

  // Menú móvil: se cierra con Escape y bloquea el scroll del fondo mientras está abierto.
  useEffect(() => {
    if (!sidebarOpen) return undefined

    const handleEscape = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false)
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleEscape)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleEscape)
    }
  }, [sidebarOpen])

  return (
    <div className="admin-layout">
      <div
        className={`admin-overlay ${sidebarOpen ? 'admin-overlay--visible' : ''}`}
        onClick={closeSidebar}
        aria-hidden
      />
      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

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
            <h1 className="admin-title">{t(`pageHeaders.${headerKey}.title`)}</h1>
            <p className="admin-desc">{t(`pageHeaders.${headerKey}.desc`)}</p>
          </div>

          <div className="admin-header-actions">
            <LanguageSelector />
            <Notifications />
          </div>
        </header>

        <main className="admin-content">
          <Suspense fallback={<AppLoader inline />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      <Assistant />
    </div>
  )
}
