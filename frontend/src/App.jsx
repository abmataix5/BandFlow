import './App.scss'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { AssociationProvider } from './contexts/AssociationContext'
import { AppRoutes } from './routes/routes'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AssociationProvider>
          <AppRoutes />
        </AssociationProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
