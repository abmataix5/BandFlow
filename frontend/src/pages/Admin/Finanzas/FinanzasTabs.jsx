import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconBank, IconCash, IconDocument, IconEuro, IconPulse, IconUsers } from '../../../components/icons'

const TABS = [
  { to: '/admin/finanzas', end: true, labelKey: 'finances.tabSummary', icon: IconPulse },
  { to: '/admin/finanzas/cobros', labelKey: 'finances.tabCollections', icon: IconEuro },
  { to: '/admin/finanzas/pagas', labelKey: 'finances.tabPayouts', icon: IconCash },
  { to: '/admin/finanzas/movimientos', labelKey: 'finances.tabMovements', icon: IconDocument },
  { to: '/admin/finanzas/socios', labelKey: 'dues.tabSocios', icon: IconUsers },
  { to: '/admin/finanzas/remesas', labelKey: 'dues.tabRemesas', icon: IconBank },
]

/** Pestañas de Tesorería. */
export default function FinanzasTabs() {
  const { t } = useTranslation()

  return (
    <nav className="fin-tabs" aria-label={t('finances.title')}>
      {TABS.map(({ to, end, labelKey, icon: Icon }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `fin-tab ${isActive ? 'is-active' : ''}`}>
          <Icon aria-hidden />
          {t(labelKey)}
        </NavLink>
      ))}
    </nav>
  )
}
