import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { format, subMonths } from 'date-fns'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useQuery } from '../../../hooks/useQuery'
import { useUrlState } from '../../../hooks/useUrlState'
import { fetchAttendanceStats } from '../../../services/attendance/attendanceService'
import '../Finanzas/Finanzas.scss'
import './AsistenciaPage.scss'

const PERIODS = ['3m', '6m', '12m', 'temporada']
const TYPES = ['', 'ensayo', 'concierto', 'calle']
const RISK = 60

/** La temporada empieza en septiembre. */
function periodStart(period) {
  const now = new Date()
  if (period === 'temporada') return new Date(now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1, 8, 1)
  return subMonths(now, { '6m': 6, '12m': 12 }[period] ?? 3)
}

function tone(pct) {
  if (pct === null || pct === undefined) return 'none'
  if (pct < RISK) return 'low'
  if (pct < 80) return 'mid'
  return 'high'
}

function Bar({ pct }) {
  return (
    <span className={`att-bar att-bar--${tone(pct)}`} aria-hidden>
      <span style={{ width: `${pct ?? 0}%` }} />
    </span>
  )
}

/** Estadísticas de asistencia por músico y por instrumento. */
export default function AsistenciaPage() {
  const { t, i18n } = useTranslation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const [url, updateUrl] = useUrlState({ periodo: '3m', tipo: '', q: '' })

  const desde = format(periodStart(url.periodo), 'yyyy-MM-dd')
  const query = useQuery(
    slug && token ? JSON.stringify(['attendance', slug, desde, url.tipo]) : null,
    (signal) => fetchAttendanceStats(token, slug, { desde, tipo: url.tipo }, { signal }),
    null,
  )
  const stats = query.data

  const musicians = useMemo(() => {
    const term = url.q.trim().toLowerCase()
    return (stats?.musicos ?? []).filter((m) => !term || `${m.nombre} ${m.instrumento ?? ''}`.toLowerCase().includes(term))
  }, [stats, url.q])

  const fmtDate = (d) => new Date(`${d}T12:00`).toLocaleDateString({ es: 'es-ES', ca: 'ca-ES', en: 'en-GB' }[i18n.language] || 'es-ES', { day: 'numeric', month: 'short' })

  return (
    <div className="fin-page att-page">
      <div className="fin-toolbar">
        <div className="fin-filters">
          <div className="fin-segmented" role="group" aria-label={t('attendance.period')}>
            {PERIODS.map((p) => (
              <button key={p} type="button" className={url.periodo === p ? 'is-active' : ''} aria-pressed={url.periodo === p} onClick={() => updateUrl({ periodo: p })}>
                {t(`attendance.periods.${p}`)}
              </button>
            ))}
          </div>
          <label className="fin-select">
            <span className="fb-sr-only">{t('attendance.type')}</span>
            <select value={url.tipo} onChange={(e) => updateUrl({ tipo: e.target.value })}>
              {TYPES.map((tp) => <option key={tp || 'all'} value={tp}>{t(`attendance.types.${tp || 'all'}`)}</option>)}
            </select>
          </label>
        </div>
      </div>

      {query.error && <div className="fin-alert fin-alert--error">{query.error}</div>}

      {!stats ? (
        <div className="fin-skeleton" aria-busy="true">{[1, 2, 3].map((i) => <div key={i} />)}</div>
      ) : stats.actos === 0 ? (
        <section className="fin-card">
          <div className="fin-empty-state fin-empty-state--inline">
            <h2>{t('attendance.emptyTitle')}</h2>
            <p>{t('attendance.emptyDesc')}</p>
          </div>
        </section>
      ) : (
        <>
          <section className="fin-kpis fin-kpis--3">
            <article className="fin-kpi">
              <span className="fin-kpi-label">{t('attendance.average')}</span>
              <strong className="fin-kpi-value">{stats.media ?? '—'} %</strong>
              <span className="fin-kpi-sub">{t('attendance.eventsWithRollCall', { count: stats.actos })}</span>
            </article>
            <article className={`fin-kpi ${stats.en_riesgo > 0 ? 'fin-kpi--danger' : 'fin-kpi--success'}`}>
              <span className="fin-kpi-label">{t('attendance.atRisk')}</span>
              <strong className="fin-kpi-value">{stats.en_riesgo}</strong>
              <span className="fin-kpi-sub">{t('attendance.atRiskHint', { pct: RISK })}</span>
            </article>
            <article className="fin-kpi">
              <span className="fin-kpi-label">{t('attendance.lowestSection')}</span>
              <strong className="fin-kpi-value att-kpi-text">{stats.secciones[0]?.instrumento ?? '—'}</strong>
              {stats.secciones[0] && <span className="fin-kpi-sub">{stats.secciones[0].porcentaje} %</span>}
            </article>
          </section>

          <section className="fin-card">
            <h2 className="att-heading">{t('attendance.bySection')}</h2>
            <ul className="att-sections">
              {stats.secciones.map((s) => (
                <li key={s.instrumento}>
                  <span className="att-sections__name">{s.instrumento}<small>{t('attendance.musicians', { count: s.musicos })}</small></span>
                  <Bar pct={s.porcentaje} />
                  <strong className={`att-pct att-pct--${tone(s.porcentaje)}`}>{s.porcentaje} %</strong>
                </li>
              ))}
            </ul>
          </section>

          <section className="fin-card">
            <div className="att-table-head">
              <h2 className="att-heading">{t('attendance.byMusician')}</h2>
              <input className="att-search" type="search" value={url.q} placeholder={t('attendance.search')} onChange={(e) => updateUrl({ q: e.target.value })} aria-label={t('attendance.search')} />
            </div>
            <div className="fin-table-wrap">
              <table className="fin-table att-table">
                <thead>
                  <tr>
                    <th>{t('attendance.musician')}</th>
                    <th>{t('attendance.instrument')}</th>
                    <th className="num">{t('attendance.attended')}</th>
                    <th>{t('attendance.percentage')}</th>
                    <th>{t('attendance.lastAbsence')}</th>
                  </tr>
                </thead>
                <tbody>
                  {musicians.map((m) => (
                    <tr key={m.id} className={m.porcentaje !== null && m.porcentaje < RISK && m.controlados >= 3 ? 'att-row--risk' : ''}>
                      <td><strong>{m.nombre}</strong>{m.estado === 'on_leave' && <span className="fin-sub">{t('attendance.onLeave')}</span>}</td>
                      <td>{m.instrumento ?? '—'}</td>
                      <td className="num">{m.controlados ? `${m.asistidos}/${m.controlados}` : '—'}</td>
                      <td>
                        {m.porcentaje === null ? <span className="fin-sub">{t('attendance.noData')}</span> : (
                          <span className="att-cell">
                            <Bar pct={m.porcentaje} />
                            <strong className={`att-pct att-pct--${tone(m.porcentaje)}`}>{m.porcentaje} %</strong>
                          </span>
                        )}
                      </td>
                      <td className="fin-nowrap">{m.ultima_falta ? fmtDate(m.ultima_falta) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="att-footnote">{t('attendance.footnote')}</p>
          </section>
        </>
      )}
    </div>
  )
}
