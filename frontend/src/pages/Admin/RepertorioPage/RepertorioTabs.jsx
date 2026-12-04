import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconList, IconMusicBook } from '../../../components/icons'

const TABS = [
  { to: '/admin/repertorio', end: true, labelKey: 'repertoire.tabWorks', icon: IconMusicBook },
  { to: '/admin/repertorio/programas', labelKey: 'repertoire.tabPrograms', icon: IconList },
]

export default function RepertorioTabs() {
  const { t } = useTranslation()

  return (
    <nav className="fin-tabs" aria-label={t('repertoire.title')}>
      {TABS.map(({ to, end, labelKey, icon: Icon }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `fin-tab ${isActive ? 'is-active' : ''}`}>
          <Icon aria-hidden />
          {t(labelKey)}
        </NavLink>
      ))}
    </nav>
  )
}
