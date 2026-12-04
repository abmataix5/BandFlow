import { BrowserRouter } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import { AuthProvider } from './contexts/AuthContext'
import { AssociationProvider } from './contexts/AssociationContext'
import { AppRoutes } from './routes/routes'

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AssociationProvider>
            <AppRoutes />
          </AssociationProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
