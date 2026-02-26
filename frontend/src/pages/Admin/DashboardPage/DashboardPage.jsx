import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  HiUserGroup,
  HiCalendar,
  HiCurrencyDollar,
  HiClipboardList,
  HiArrowRight,
} from 'react-icons/hi'
import { useAuth } from '../../../contexts/AuthContext'
import { useAssociation } from '../../../contexts/AssociationContext'
import { fetchMembers } from '../../../services/associations/associationService'
import { fetchJoinRequests } from '../../../services/associations/associationService'
import './DashboardPage.scss'

export default function DashboardPage() {
  const { user } = useAuth()
  const { currentAssociation } = useAssociation()
  const [stats, setStats] = useState({ members: 0, pendingRequests: 0 })

  useEffect(() => {
    const token = localStorage.getItem('flowband_token')
    if (!currentAssociation || !token) return
    Promise.all([
      fetchMembers(token, currentAssociation.slug),
      fetchJoinRequests(token, currentAssociation.slug),
    ])
      .then(([members, requests]) => {
        setStats({ members: members?.length ?? 0, pendingRequests: requests?.length ?? 0 })
      })
      .catch(() => {})
  }, [currentAssociation?.id, currentAssociation?.slug])

  const greeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Buenos días'
    if (hour < 19) return 'Buenas tardes'
    return 'Buenas noches'
  }

  const quickActions = [
    { icon: HiUserGroup, label: 'Ver miembros', path: '/admin/miembros', color: 'members' },
    { icon: HiClipboardList, label: 'Solicitudes de entrada', path: '/admin/solicitudes', color: 'requests' },
    { icon: HiCalendar, label: 'Eventos', path: '/admin/eventos', color: 'events' },
    { icon: HiCurrencyDollar, label: 'Finanzas', path: '/admin/cuentas', color: 'accounts' },
  ]

  return (
    <div className="dashboard-page">
      <div className="dashboard-hero">
        <h1 className="dashboard-greeting">
          {greeting()}, <span>{user?.name?.split(' ')[0] || 'Admin'}</span>
        </h1>
        <p className="dashboard-subtitle">
          {currentAssociation?.name
            ? `Panel de administración de ${currentAssociation.name}`
            : 'Panel de administración de FlowBand'}
        </p>
      </div>

      <div className="dashboard-stats">
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon--members">
            <HiUserGroup />
          </div>
          <div className="dashboard-stat-content">
            <span className="dashboard-stat-value">{stats.members}</span>
            <span className="dashboard-stat-label">Miembros</span>
          </div>
        </div>
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon--requests">
            <HiClipboardList />
          </div>
          <div className="dashboard-stat-content">
            <span className="dashboard-stat-value">{stats.pendingRequests}</span>
            <span className="dashboard-stat-label">Solicitudes de entrada</span>
          </div>
        </div>
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon--events">
            <HiCalendar />
          </div>
          <div className="dashboard-stat-content">
            <span className="dashboard-stat-value">—</span>
            <span className="dashboard-stat-label">Eventos</span>
          </div>
        </div>
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon--accounts">
            <HiCurrencyDollar />
          </div>
          <div className="dashboard-stat-content">
            <span className="dashboard-stat-value">—</span>
            <span className="dashboard-stat-label">Finanzas</span>
          </div>
        </div>
      </div>

      <div className="dashboard-section">
        <h2>Acciones rápidas</h2>
        <div className="dashboard-actions">
          {quickActions.map(({ icon: Icon, label, path, color }) => (
            <Link
              key={path}
              to={path}
              className={`dashboard-action-card dashboard-action-card--${color}`}
            >
              <Icon className="dashboard-action-icon" />
              <span>{label}</span>
              <HiArrowRight className="dashboard-action-arrow" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
