import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconKey, IconStar, IconTrumpet, IconUser } from '../../components/icons'
import TenureMedal from '../../components/TenureMedal/TenureMedal'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import { useFlashMessage } from '../../hooks/useFlashMessage'
import { useQuery } from '../../hooks/useQuery'
import { fetchMyProfile, updateMyAccount, updateMyPassword } from '../../services/myband/myBandService'
import { eventTypeLabel } from '../../utils/eventLabels'
import { roleLabelKey } from '../../utils/roles'
import { getInitials } from '../../utils/text'
import { formatTenure, getTenureTier } from '../../utils/tenure'
import { useMbFormat } from './format'

const LEVEL_KEYS = { amateur: 'levelAmateur', amateur_plus: 'levelAmateurPlus', profesional: 'levelProfesional' }
const STATUS_KEYS = { active: 'statusActive', inactive: 'statusInactive', on_leave: 'statusOnLeave' }

/** Datos personales editables (nombre, apellidos y teléfono). */
function AccountForm({ user, token, onSaved }) {
  const { t } = useTranslation()
  const [form, setForm] = useState({ first_name: user.first_name ?? '', last_name: user.last_name ?? '', phone: user.phone ?? '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const changed = form.first_name !== (user.first_name ?? '') || form.last_name !== (user.last_name ?? '') || form.phone !== (user.phone ?? '')
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await updateMyAccount(token, { first_name: form.first_name.trim(), last_name: form.last_name.trim() || null, phone: form.phone.trim() || null })
      await onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="mb-card mb-form" onSubmit={handleSubmit}>
      <h2 className="mb-card-title"><IconUser aria-hidden />{t('myBand.myData')}</h2>
      <div className="mb-form-row">
        <label className="mb-field"><span>{t('auth.name')}</span><input value={form.first_name} onChange={set('first_name')} required maxLength={100} autoComplete="given-name" /></label>
        <label className="mb-field"><span>{t('myBand.lastName')}</span><input value={form.last_name} onChange={set('last_name')} maxLength={150} autoComplete="family-name" /></label>
      </div>
      <div className="mb-form-row">
        <label className="mb-field"><span>{t('auth.phone')}</span><input value={form.phone} onChange={set('phone')} maxLength={30} inputMode="tel" autoComplete="tel" /></label>
        <label className="mb-field"><span>{t('auth.email')}</span><input value={user.email} disabled /></label>
      </div>
      <p className="mb-hint">{t('myBand.emailHint')}</p>
      {error && <p className="mb-error" role="alert">{error}</p>}
      <div className="mb-form-actions">
        <button type="submit" className="fb-btn fb-btn--primary" disabled={!changed || saving || !form.first_name.trim()}>
          {saving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </form>
  )
}

/** Cambio de contraseña con la actual. */
function PasswordForm({ token, onSaved }) {
  const { t } = useTranslation()
  const empty = { current_password: '', password: '', password_confirmation: '' }
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const mismatch = form.password_confirmation && form.password !== form.password_confirmation

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await updateMyPassword(token, form)
      setForm(empty)
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="mb-card mb-form" onSubmit={handleSubmit}>
      <h2 className="mb-card-title"><IconKey aria-hidden />{t('myBand.changePassword')}</h2>
      <label className="mb-field"><span>{t('myBand.currentPassword')}</span><input type="password" value={form.current_password} onChange={set('current_password')} required autoComplete="current-password" /></label>
      <div className="mb-form-row">
        <label className="mb-field"><span>{t('myBand.newPassword')}</span><input type="password" value={form.password} onChange={set('password')} required minLength={8} autoComplete="new-password" /></label>
        <label className="mb-field"><span>{t('auth.confirmPassword')}</span><input type="password" value={form.password_confirmation} onChange={set('password_confirmation')} required autoComplete="new-password" /></label>
      </div>
      {mismatch && <p className="mb-error">{t('myBand.passwordsDontMatch')}</p>}
      {error && <p className="mb-error" role="alert">{error}</p>}
      <div className="mb-form-actions">
        <button type="submit" className="fb-btn fb-btn--secondary" disabled={saving || mismatch || !form.current_password || form.password.length < 8}>
          {saving ? t('common.saving') : t('myBand.updatePassword')}
        </button>
      </div>
    </form>
  )
}

/** Área del músico · Mi perfil. */
export default function MiPerfilPage() {
  const { t, i18n } = useTranslation()
  const fmt = useMbFormat(i18n, t)
  const { token, user, refreshUser } = useAuth()
  const { currentAssociation } = useAssociation()
  const slug = currentAssociation?.slug
  const [successMsg, flash] = useFlashMessage()

  const query = useQuery(slug && token ? `my-profile:${slug}` : null, (signal) => fetchMyProfile(token, slug, { signal }), null)

  if (query.error) return <div className="mb-error-box">{query.error}</div>
  if (!query.data || !user) return <div className="mb-skeleton"><div /><div /><div /></div>

  const { member, profile } = query.data
  const tier = getTenureTier(member.tenure_years, member.tenure_months)
  const tenure = formatTenure(member.tenure_years, member.tenure_months, t)
  const history = profile.asistencia
  const instruments = [...member.instruments].sort((a, b) => Number(b.is_primary) - Number(a.is_primary))

  return (
    <div className="mb-page">
      <section className="mb-id-card">
        <span className="mb-id-avatar" aria-hidden>{getInitials(user.name)}</span>
        <div className="mb-id-main">
          <h2>{user.name}</h2>
          {member.stage_name && <p className="mb-id-stage">«{member.stage_name}»</p>}
          <p className="mb-id-meta">
            {t(roleLabelKey(member.role))} · {currentAssociation.name}
          </p>
        </div>
        {tier && (
          <div className="mb-id-tenure">
            <TenureMedal years={member.tenure_years} months={member.tenure_months} size={44} title={t(`membersPage.tenureBadge.${tier}`)} />
            <span>
              <strong>{tenure}</strong>
              {member.membership_since && <small>{t('myBand.memberSince', { date: fmt.date(member.membership_since) })}</small>}
            </span>
          </div>
        )}
      </section>

      {successMsg && <div className="mb-flash" role="status">{successMsg}</div>}

      <div className="mb-detail-grid">
        <div className="mb-detail-main">
          <AccountForm key={`${user.first_name}|${user.last_name}|${user.phone}`} user={user} token={token}
            onSaved={async () => { await refreshUser(); query.reload(); flash(t('myBand.dataSaved')) }} />

          <section className="mb-card">
            <h2 className="mb-card-title"><IconTrumpet aria-hidden />{t('myBand.inTheBand')}</h2>
            <dl className="mb-info">
              <div>
                <dt>{t('myBand.instruments')}</dt>
                <dd className="mb-tags">
                  {instruments.length > 0
                    ? instruments.map((i) => <span key={i.id} className={`mb-tag ${i.is_primary ? 'is-primary' : ''}`}>{i.is_primary && <IconStar aria-hidden />}{i.name}</span>)
                    : '—'}
                </dd>
              </div>
              <div><dt>{t('membersPage.level')}</dt><dd>{member.level ? t(`membersPage.${LEVEL_KEYS[member.level]}`) : '—'}</dd></div>
              <div>
                <dt>{t('myBand.paymentPercent')}</dt>
                <dd>{member.payment_percentage} % <span className="mb-muted">· {t('myBand.paymentPercentHint')}</span></dd>
              </div>
              <div><dt>{t('membersPage.status')}</dt><dd>{t(`membersPage.${STATUS_KEYS[member.status] ?? 'statusActive'}`)}{member.leave_until && ` · ${t('myBand.until', { date: fmt.date(member.leave_until) })}`}</dd></div>
            </dl>
            <p className="mb-hint">{t('myBand.bandDataHint')}</p>
          </section>

          <PasswordForm token={token} onSaved={() => flash(t('myBand.passwordSaved'))} />
        </div>

        <aside className="mb-detail-side">
          <section className="mb-card">
            <h2 className="mb-card-title">{t('myBand.loanedInstruments')}</h2>
            {profile.prestados.length === 0 ? (
              <p className="mb-muted">{t('myBand.noLoans')}</p>
            ) : (
              <ul className="mb-loans">
                {profile.prestados.map((i) => (
                  <li key={i.id}>
                    <strong>{i.nombre}</strong>
                    <span className="mb-muted">
                      {[i.tipo, i.marca, i.numero && `#${i.numero}`, i.serie && `${t('myBand.serial')} ${i.serie}`].filter(Boolean).join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mb-card">
            <h2 className="mb-card-title">{t('myBand.attendanceHistory')}</h2>
            {history.con_lista === 0 ? (
              <p className="mb-muted">{t('myBand.noAttendanceYet')}</p>
            ) : (
              <>
                <div className="mb-attendance">
                  <strong>{history.porcentaje} %</strong>
                  <span>{t('myBand.attendanceDetail', { attended: history.asistidos, total: history.con_lista })}</span>
                </div>
                <span className="mb-meter" aria-hidden><i style={{ width: `${history.porcentaje}%` }} /></span>
                <ul className="mb-attendance-types">
                  {history.por_tipo.map((row) => (
                    <li key={row.tipo}><span>{eventTypeLabel({ tipo: row.tipo }, t)}</span><strong>{row.asistidos}/{row.total}</strong></li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
