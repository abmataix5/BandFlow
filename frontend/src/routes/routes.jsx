import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import { canAccessPanel, canManage } from '../utils/roles'
import { useAuth } from '../contexts/AuthContext'
import { useAssociation } from '../contexts/AssociationContext'
import AppLoader from '../components/AppLoader'
import { peekAfterLogin } from '../utils/afterLogin'

// Cada página se descarga solo cuando se visita.
const AdminLayout = lazy(() => import('../layouts/AdminLayout'))
const AuthPage = lazy(() => import('../pages/AuthPage/AuthPage'))
const MiBandaLayout = lazy(() => import('../pages/MiBanda/MiBandaLayout'))
const MiInicioPage = lazy(() => import('../pages/MiBanda/MiInicioPage'))
const MisActosPage = lazy(() => import('../pages/MiBanda/MisActosPage'))
const MiActoPage = lazy(() => import('../pages/MiBanda/MiActoPage'))
const MisPagasPage = lazy(() => import('../pages/MiBanda/MisPagasPage'))
const MiPerfilPage = lazy(() => import('../pages/MiBanda/MiPerfilPage'))
const LandingPage = lazy(() => import('../pages/LandingPage/LandingPage'))
const JoinPage = lazy(() => import('../pages/JoinPage/JoinPage'))
const PublicAgendaPage = lazy(() => import('../pages/PublicAgenda/PublicAgendaPage'))
const ResetPasswordPage = lazy(() => import('../pages/ResetPasswordPage/ResetPasswordPage'))
const DashboardPage = lazy(() => import('../pages/Admin/DashboardPage/DashboardPage'))
const OnboardingPage = lazy(() => import('../pages/Admin/OnboardingPage/OnboardingPage'))
const MiembrosPage = lazy(() => import('../pages/Admin/MiembrosPage/MiembrosPage'))
const EventosPage = lazy(() => import('../pages/Admin/EventosPage/EventosPage'))
const AsignarMusicosPage = lazy(() => import('../pages/Admin/AsignarMusicosPage/AsignarMusicosPage'))
const PasarListaPage = lazy(() => import('../pages/Admin/PasarListaPage/PasarListaPage'))
const SolicitudesPage = lazy(() => import('../pages/Admin/SolicitudesPage/SolicitudesPage'))
const ResumenFinanzasPage = lazy(() => import('../pages/Admin/Finanzas/ResumenPage'))
const CobrosPage = lazy(() => import('../pages/Admin/Finanzas/CobrosPage'))
const MovimientosPage = lazy(() => import('../pages/Admin/Finanzas/MovimientosPage'))
const PagasPage = lazy(() => import('../pages/Admin/Finanzas/PagasPage'))
const PagaFormPage = lazy(() => import('../pages/Admin/Finanzas/PagaFormPage'))
const PagaDetailPage = lazy(() => import('../pages/Admin/Finanzas/PagaDetailPage'))
const InventarioPage = lazy(() => import('../pages/Admin/InventarioPage/InventarioPage'))
const ConfiguracionPage = lazy(() => import('../pages/Admin/ConfiguracionPage/ConfiguracionPage'))
const AsistenciaPage = lazy(() => import('../pages/Admin/AsistenciaPage/AsistenciaPage'))
const CheckinPage = lazy(() => import('../pages/CheckinPage/CheckinPage'))
const ObrasPage = lazy(() => import('../pages/Admin/RepertorioPage/ObrasPage'))
const ProgramasPage = lazy(() => import('../pages/Admin/RepertorioPage/ProgramasPage'))
const MisPartiturasPage = lazy(() => import('../pages/MiBanda/MisPartiturasPage'))
const PresupuestosPage = lazy(() => import('../pages/Admin/ContratacionPage/PresupuestosPage'))
const QuoteFormPage = lazy(() => import('../pages/Admin/ContratacionPage/QuoteFormPage'))
const ClientesPage = lazy(() => import('../pages/Admin/ContratacionPage/ClientesPage'))
const SociosPage = lazy(() => import('../pages/Admin/Finanzas/SociosPage'))
const RemesasPage = lazy(() => import('../pages/Admin/Finanzas/RemesasPage'))
const RemesaDetailPage = lazy(() => import('../pages/Admin/Finanzas/RemesaDetailPage'))

const homeFor = (user, isAdmin) => (!user ? '/' : isAdmin ? '/admin' : '/mi-banda')

/** Solo para visitantes: con sesión iniciada se redirige a su inicio. */
function GuestOnly() {
  const { user, isAdmin } = useAuth()
  return user ? <Navigate to={peekAfterLogin() || homeFor(user, isAdmin)} replace /> : <Outlet />
}

/** Portada pública para visitantes; inicio propio para quien ya tiene sesión. */
function HomeRoute() {
  const { user, isAdmin } = useAuth()
  const location = useLocation()

  // Enlaces de invitación antiguos: /?join=slug
  const joinSlug = new URLSearchParams(location.search).get('join')
  if (joinSlug) return <Navigate to={`/join?slug=${encodeURIComponent(joinSlug)}`} replace />

  if (!user) return <LandingPage />

  return <Navigate to={isAdmin ? '/admin' : '/mi-banda'} replace />
}

/** Área del músico: para cualquiera con sesión, gestione o no. */
function MemberRoute() {
  const { user } = useAuth()
  return user ? <MiBandaLayout /> : <Navigate to="/auth" replace />
}

/** Panel de administración: sin asociación que gestionar se muestra el onboarding. */
function AdminRoute() {
  const { user } = useAuth()
  const { hasAdminAssociation, adminAssociations, currentAssociation, setCurrentAssociation, loading } = useAssociation()
  const location = useLocation()
  const needsSwitch = hasAdminAssociation && !canAccessPanel(currentAssociation)

  // Si se viene del área del músico con una banda en la que solo se toca,
  // el panel abre la primera que se gestiona.
  useEffect(() => {
    if (needsSwitch) setCurrentAssociation(adminAssociations[0])
  }, [needsSwitch, adminAssociations, setCurrentAssociation])

  if (!user) return <Navigate to="/auth" replace />
  if (loading || needsSwitch) return <AppLoader />
  if (!hasAdminAssociation) return <OnboardingPage />

  // El tesorero solo accede a Tesorería.
  if (!canManage(currentAssociation) && !location.pathname.startsWith('/admin/finanzas')) {
    return <Navigate to="/admin/finanzas" replace />
  }

  return <AdminLayout />
}

function Fallback() {
  const { user, isAdmin } = useAuth()
  return <Navigate to={homeFor(user, isAdmin)} replace />
}

export function AppRoutes() {
  const { loading } = useAuth()

  if (loading) return <AppLoader />

  return (
    <Suspense fallback={<AppLoader />}>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/auth" element={<AuthPage />} />
        </Route>

        {/* Enlaces públicos: invitación y restablecer contraseña */}
        <Route path="/join" element={<JoinPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        {/* Agenda pública de actos de una banda (sin sesión, sin datos económicos) */}
        <Route path="/agenda/:slug" element={<PublicAgendaPage />} />
        {/* Fichaje con el QR de asistencia (pide sesión si no la hay) */}
        <Route path="/fichar/:code" element={<CheckinPage />} />

        <Route path="/" element={<HomeRoute />} />

        <Route path="/mi-banda" element={<MemberRoute />}>
          <Route index element={<MiInicioPage />} />
          <Route path="actos" element={<MisActosPage />} />
          <Route path="actos/:eventId" element={<MiActoPage />} />
          <Route path="pagas" element={<MisPagasPage />} />
          <Route path="partituras" element={<MisPartiturasPage />} />
          <Route path="perfil" element={<MiPerfilPage />} />
        </Route>

        <Route path="/admin" element={<AdminRoute />}>
          <Route index element={<DashboardPage />} />
          <Route path="miembros" element={<MiembrosPage />} />
          <Route path="eventos" element={<Navigate to="/admin/eventos/conciertos-ensayos" replace />} />
          <Route path="eventos/calle" element={<EventosPage eventType="calle" />} />
          <Route path="eventos/conciertos-ensayos" element={<EventosPage eventType="conciertos-ensayos" />} />
          <Route path="eventos/:eventId/asignar" element={<AsignarMusicosPage />} />
          <Route path="eventos/:eventId/pasar-lista" element={<PasarListaPage />} />
          <Route path="asistencia" element={<AsistenciaPage />} />
          <Route path="repertorio" element={<ObrasPage />} />
          <Route path="repertorio/programas" element={<ProgramasPage />} />
          <Route path="contratacion" element={<PresupuestosPage />} />
          <Route path="contratacion/presupuestos/nuevo" element={<QuoteFormPage />} />
          <Route path="contratacion/presupuestos/:quoteId" element={<QuoteFormPage key="edit" />} />
          <Route path="contratacion/clientes" element={<ClientesPage />} />
          <Route path="solicitudes" element={<SolicitudesPage />} />
          <Route path="finanzas" element={<ResumenFinanzasPage />} />
          <Route path="finanzas/cobros" element={<CobrosPage />} />
          <Route path="finanzas/movimientos" element={<MovimientosPage />} />
          <Route path="finanzas/socios" element={<SociosPage />} />
          <Route path="finanzas/remesas" element={<RemesasPage />} />
          <Route path="finanzas/remesas/:remesaId" element={<RemesaDetailPage />} />
          <Route path="finanzas/pagas" element={<PagasPage />} />
          <Route path="finanzas/pagas/nueva" element={<PagaFormPage />} />
          <Route path="finanzas/pagas/:payoutId" element={<PagaDetailPage />} />
          <Route path="finanzas/pagas/:payoutId/editar" element={<PagaFormPage />} />
          <Route path="cuentas" element={<Navigate to="/admin/finanzas" replace />} />
          <Route path="inventario" element={<Navigate to="/admin/inventario/instrumentos" replace />} />
          <Route path="inventario/instrumentos" element={<InventarioPage activeTab="instruments" />} />
          <Route path="inventario/categorias" element={<InventarioPage activeTab="categories" />} />
          <Route path="configuracion" element={<ConfiguracionPage />} />
        </Route>

        <Route path="*" element={<Fallback />} />
      </Routes>
    </Suspense>
  )
}
