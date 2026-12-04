import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconBuilding, IconContract } from '../../../components/icons'

const TABS = [
  { to: '/admin/contratacion', end: true, labelKey: 'contracting.tabQuotes', icon: IconContract },
  { to: '/admin/contratacion/clientes', labelKey: 'contracting.tabClients', icon: IconBuilding },
]

export default function ContratacionTabs() {
  const { t } = useTranslation()

  return (
    <nav className="fin-tabs" aria-label={t('contracting.title')}>
      {TABS.map(({ to, end, labelKey, icon: Icon }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `fin-tab ${isActive ? 'is-active' : ''}`}>
          <Icon aria-hidden />
          {t(labelKey)}
        </NavLink>
      ))}
    </nav>
  )
}
