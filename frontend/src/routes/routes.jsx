import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useAssociation } from '../contexts/AssociationContext'
import AdminLayout from '../layouts/AdminLayout'
import {
  AuthPage,
  HomePage,
  JoinPage,
  ResetPasswordPage,
  DashboardPage,
  OnboardingPage,
  MiembrosPage,
  EventosPage,
  AsignarMusicosPage,
  PasarListaPage,
  SolicitudesPage,
  CuentasPage,
  InventarioPage,
  ConfiguracionPage,
} from '../pages'

function AdminGate({ children }) {
  const { hasAdminAssociation, loading } = useAssociation()

  if (loading) return <div className="app-loading">Cargando...</div>
  if (!hasAdminAssociation) return <OnboardingPage />

  return children
}

export function AppRoutes() {
  const { user, loading, isAdmin } = useAuth()
  const location = useLocation()

  if (loading) return <div className="app-loading">Cargando...</div>

  return (
    <Routes>
      {/* Sin sesión → /auth */}
      <Route
        path="/auth"
        element={
          !user
            ? <AuthPage />
            : <Navigate to={isAdmin ? '/admin' : '/'} replace />
        }
      />

      {/* Unirse a asociación (enlace de invitación) */}
      <Route path="/join" element={<JoinPage />} />

      {/* Establecer/restablecer contraseña (desde enlace de email) */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Usuario normal */}
      <Route
        path="/"
        element={
          (() => {
            const joinParam = new URLSearchParams(location.search).get('join')
            if (joinParam) {
              return <Navigate to={`/join?slug=${encodeURIComponent(joinParam)}`} replace />
            }
            if (!user) {
              return <Navigate to={`/auth${location.search || ''}`} replace />
            }
            if (isAdmin) {
              return <Navigate to="/admin" replace />
            }
            return <HomePage />
          })()
        }
      />

      {/* Panel admin: cualquier usuario puede acceder; sin asociaciones se muestra onboarding */}
      <Route
        path="/admin"
        element={
          !user
            ? <Navigate to="/auth" replace />
            : (
                <AdminGate>
                  <AdminLayout />
                </AdminGate>
              )
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="miembros" element={<MiembrosPage />} />
        <Route path="eventos" element={<Navigate to="/admin/eventos/conciertos-ensayos" replace />} />
        <Route path="eventos/calle" element={<EventosPage eventType="calle" />} />
        <Route path="eventos/conciertos-ensayos" element={<EventosPage eventType="conciertos-ensayos" />} />
        <Route path="eventos/:eventId/asignar" element={<AsignarMusicosPage />} />
        <Route path="eventos/:eventId/pasar-lista" element={<PasarListaPage />} />
        <Route path="solicitudes" element={<SolicitudesPage />} />
        <Route path="cuentas" element={<CuentasPage />} />
        <Route path="inventario" element={<Navigate to="/admin/inventario/instrumentos" replace />} />
        <Route path="inventario/instrumentos" element={<InventarioPage activeTab="instruments" />} />
        <Route path="inventario/categorias" element={<InventarioPage activeTab="categories" />} />
        <Route path="configuracion" element={<ConfiguracionPage />} />
      </Route>

      <Route path="*" element={<Navigate to={user ? (isAdmin ? '/admin' : '/') : '/auth'} replace />} />
    </Routes>
  )
}
