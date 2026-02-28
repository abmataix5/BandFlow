import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation()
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
      .then(([membersData, requests]) => {
        const total = membersData?.members?.length ?? 0
        setStats({ members: total, pendingRequests: requests?.length ?? 0 })
      })
      .catch(() => {})
  }, [currentAssociation?.id, currentAssociation?.slug])

  const greeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return t('dashboard.goodMorning')
    if (hour < 19) return t('dashboard.goodAfternoon')
    return t('dashboard.goodEvening')
  }

  const quickActions = [
    { icon: HiUserGroup, labelKey: 'dashboard.viewMembers', path: '/admin/miembros', color: 'members' },
    { icon: HiClipboardList, labelKey: 'dashboard.requests', path: '/admin/solicitudes', color: 'requests' },
    { icon: HiCalendar, labelKey: 'dashboard.events', path: '/admin/eventos', color: 'events' },
    { icon: HiCurrencyDollar, labelKey: 'dashboard.finances', path: '/admin/cuentas', color: 'accounts' },
  ]

  return (
    <div className="dashboard-page">
      <div className="dashboard-hero">
        <h1 className="dashboard-greeting">
          {greeting()}, <span>{user?.name?.split(' ')[0] || 'Admin'}</span>
        </h1>
        <p className="dashboard-subtitle">
          {currentAssociation?.name
            ? t('dashboard.adminOf', { name: currentAssociation.name })
            : t('dashboard.adminOfFlowBand')}
        </p>
      </div>

      <div className="dashboard-stats">
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon--members">
            <HiUserGroup />
          </div>
          <div className="dashboard-stat-content">
            <span className="dashboard-stat-value">{stats.members}</span>
            <span className="dashboard-stat-label">{t('dashboard.members')}</span>
          </div>
        </div>
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon--requests">
            <HiClipboardList />
          </div>
          <div className="dashboard-stat-content">
            <span className="dashboard-stat-value">{stats.pendingRequests}</span>
            <span className="dashboard-stat-label">{t('dashboard.requests')}</span>
          </div>
        </div>
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon--events">
            <HiCalendar />
          </div>
          <div className="dashboard-stat-content">
            <span className="dashboard-stat-value">—</span>
            <span className="dashboard-stat-label">{t('dashboard.events')}</span>
          </div>
        </div>
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon--accounts">
            <HiCurrencyDollar />
          </div>
          <div className="dashboard-stat-content">
            <span className="dashboard-stat-value">—</span>
            <span className="dashboard-stat-label">{t('dashboard.finances')}</span>
          </div>
        </div>
      </div>

      <div className="dashboard-section">
        <h2>{t('dashboard.quickActions')}</h2>
        <div className="dashboard-actions">
          {quickActions.map(({ icon: Icon, labelKey, path, color }) => (
            <Link
              key={path}
              to={path}
              className={`dashboard-action-card dashboard-action-card--${color}`}
            >
              <Icon className="dashboard-action-icon" />
              <span>{t(labelKey)}</span>
              <HiArrowRight className="dashboard-action-arrow" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
