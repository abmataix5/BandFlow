import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useAssociation } from '../contexts/AssociationContext'
import AdminLayout from '../layouts/AdminLayout'
import {
  AuthPage,
  HomePage,
  DashboardPage,
  OnboardingPage,
  MiembrosPage,
  EventosPage,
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

      {/* Usuario normal */}
      <Route
        path="/"
        element={
          !user
            ? <Navigate to="/auth" replace />
            : isAdmin
              ? <Navigate to="/admin" replace />
              : <HomePage />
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
        <Route path="eventos" element={<EventosPage />} />
        <Route path="solicitudes" element={<SolicitudesPage />} />
        <Route path="cuentas" element={<CuentasPage />} />
        <Route path="inventario" element={<InventarioPage />} />
        <Route path="configuracion" element={<ConfiguracionPage />} />
      </Route>

      <Route path="*" element={<Navigate to={user ? (isAdmin ? '/admin' : '/') : '/auth'} replace />} />
    </Routes>
  )
}
