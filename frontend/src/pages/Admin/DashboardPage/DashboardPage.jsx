import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { format, isToday, isTomorrow } from 'date-fns'
import {
  IconArrowRight,
  IconCalendar,
  IconClipboard,
  IconEuro,
  IconParade,
  IconPin,
  IconScore,
  IconSettings,
  IconTrumpet,
  IconUsers,
} from '../../../components/icons'
import { useAuth } from '../../../contexts/AuthContext'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useDashboardSummary } from '../../../hooks'
import { getDateFnsLocale } from '../../../utils/date'
import './DashboardPage.scss'

const EVENT_TYPE_KEYS = {
  ensayo: 'eventsPage.tipoEnsayo',
  concierto: 'eventsPage.tipoConcierto',
  calle: 'eventsPage.tipoCalle',
  personalizado: 'eventsPage.tipoPersonalizado',
}

const SHORTCUTS = [
  { icon: IconUsers, labelKey: 'nav.members', path: '/admin/miembros' },
  { icon: IconParade, labelKey: 'pageHeaders.eventsCalle.title', path: '/admin/eventos/calle' },
  { icon: IconScore, labelKey: 'pageHeaders.eventsConciertosEnsayos.title', path: '/admin/eventos/conciertos-ensayos' },
  { icon: IconTrumpet, labelKey: 'nav.inventory', path: '/admin/inventario/instrumentos' },
  { icon: IconEuro, labelKey: 'nav.finances', path: '/admin/finanzas' },
  { icon: IconSettings, labelKey: 'nav.settings', path: '/admin/configuracion' },
]

function greetingKey(date = new Date()) {
  const hour = date.getHours()
  if (hour >= 6 && hour < 13) return 'dashboard.goodMorning'
  if (hour >= 13 && hour < 20) return 'dashboard.goodAfternoon'
  return 'dashboard.goodEvening'
}

function StatCard({ icon: Icon, tone, value, label, hint, to }) {
  return (
    <Link to={to} className={`dashboard-stat dashboard-stat--${tone}`}>
      <span className="dashboard-stat-icon" aria-hidden>
        <Icon />
      </span>
      <span className="dashboard-stat-value">{value ?? '—'}</span>
      <span className="dashboard-stat-label">{label}</span>
      <span className="dashboard-stat-hint">{hint}</span>
    </Link>
  )
}

function UpcomingEvent({ event }) {
  const { t, i18n } = useTranslation()
  const locale = getDateFnsLocale(i18n.language)
  const date = new Date(event.fecha_hora)
  const isStreet = event.tipo === 'calle'

  const dayLabel = isToday(date)
    ? t('dashboard.today')
    : isTomorrow(date)
      ? t('dashboard.tomorrow')
      : format(date, 'EEEE', { locale })

  return (
    <li>
      <Link
        to={isStreet ? '/admin/eventos/calle' : '/admin/eventos/conciertos-ensayos'}
        className="dashboard-event"
      >
        <time className="dashboard-event-date" dateTime={event.fecha_hora}>
          <span className="dashboard-event-month">{format(date, 'MMM', { locale })}</span>
          <span className="dashboard-event-day">{format(date, 'd')}</span>
        </time>
        <span className="dashboard-event-body">
          <span className="dashboard-event-name">{event.nombre}</span>
          <span className="dashboard-event-meta">
            <span className="dashboard-event-when">
              {dayLabel} · {format(date, 'HH:mm')}
            </span>
            {event.lugar && (
              <span className="dashboard-event-place">
                <IconPin /> {event.lugar}
              </span>
            )}
          </span>
        </span>
        <span className={`fb-badge ${isStreet ? 'fb-badge--warning' : 'fb-badge--primary'}`}>
          {event.tipo === 'personalizado' && event.tipo_personalizado
            ? event.tipo_personalizado
            : t(EVENT_TYPE_KEYS[event.tipo] || EVENT_TYPE_KEYS.personalizado)}
        </span>
      </Link>
    </li>
  )
}

export default function DashboardPage() {
  const { t, i18n } = useTranslation()
  const { user, token } = useAuth()
  const { currentAssociation } = useAssociation()
  const summary = useDashboardSummary(currentAssociation, token)

  const firstName = user?.first_name || user?.name?.split(' ')[0] || ''
  const today = format(new Date(), 'PPPP', { locale: getDateFnsLocale(i18n.language) })

  return (
    <div className="dashboard-page">
      <section className="dashboard-hero">
        <div className="dashboard-hero-text">
          <p className="dashboard-date">{today}</p>
          <h2 className="dashboard-greeting">
            {t(greetingKey())}
            {firstName && (
              <>
                , <em>{firstName}</em>
              </>
            )}
          </h2>
          <p className="dashboard-subtitle">
            {currentAssociation?.name
              ? t('dashboard.summaryOf', { name: currentAssociation.name })
              : t('dashboard.adminOfFlowBand')}
          </p>
        </div>
        <Link to="/admin/eventos/conciertos-ensayos" className="fb-btn dashboard-hero-cta">
          <IconCalendar />
          {t('eventsPage.addEvent')}
        </Link>
      </section>

      <section className="dashboard-stats" aria-busy={summary.loading}>
        <StatCard
          icon={IconUsers}
          tone="primary"
          to="/admin/miembros"
          value={summary.activeMembers}
          label={t('dashboard.activeMembers')}
          hint={summary.totalMembers != null ? t('dashboard.ofTotal', { total: summary.totalMembers }) : ' '}
        />
        <StatCard
          icon={IconClipboard}
          tone="brass"
          to="/admin/solicitudes"
          value={summary.pendingRequests}
          label={t('dashboard.pendingRequests')}
          hint={summary.pendingRequests ? t('dashboard.pendingRequestsHint') : t('dashboard.noPendingRequests')}
        />
        <StatCard
          icon={IconCalendar}
          tone="success"
          to="/admin/eventos/conciertos-ensayos"
          value={summary.upcomingCount}
          label={t('dashboard.upcomingEvents')}
          hint={t('dashboard.upcomingEventsHint')}
        />
        <StatCard
          icon={IconTrumpet}
          tone="ink"
          to="/admin/inventario/instrumentos"
          value={summary.instruments}
          label={t('dashboard.inventoryInstruments')}
          hint={t('dashboard.inventoryInstrumentsHint')}
        />
      </section>

      <div className="dashboard-columns">
        <section className="dashboard-panel">
          <header className="dashboard-panel-header">
            <h2>{t('dashboard.upcomingEvents')}</h2>
            <Link to="/admin/eventos/conciertos-ensayos" className="dashboard-panel-link">
              {t('dashboard.seeAll')} <IconArrowRight />
            </Link>
          </header>

          {summary.upcomingEvents.length > 0 ? (
            <ul className="dashboard-events">
              {summary.upcomingEvents.map((event) => (
                <UpcomingEvent key={event.id} event={event} />
              ))}
            </ul>
          ) : (
            <div className="dashboard-empty">
              <span className="dashboard-empty-icon" aria-hidden>
                <IconScore />
              </span>
              <p className="dashboard-empty-title">
                {summary.loading ? t('common.loading') : t('dashboard.noUpcoming')}
              </p>
              {!summary.loading && <p className="dashboard-empty-desc">{t('dashboard.noUpcomingDesc')}</p>}
            </div>
          )}
        </section>

        <section className="dashboard-panel">
          <header className="dashboard-panel-header">
            <h2>{t('dashboard.shortcuts')}</h2>
          </header>
          <nav className="dashboard-shortcuts">
            {SHORTCUTS.map(({ icon: Icon, labelKey, path }) => (
              <Link key={path} to={path} className="dashboard-shortcut">
                <span className="dashboard-shortcut-icon" aria-hidden>
                  <Icon />
                </span>
                <span>{t(labelKey)}</span>
                <IconArrowRight className="dashboard-shortcut-arrow" />
              </Link>
            ))}
          </nav>
        </section>
      </div>
    </div>
  )
}
