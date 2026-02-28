import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import {
  fetchMembers,
  updateMember,
  deleteMember,
} from '../../../services/associations/associationService'
import { fetchInstruments } from '../../../services/instruments/instrumentService'
import {
  HiMail,
  HiPhone,
  HiUserGroup,
  HiBan,
  HiPause,
  HiPencil,
  HiTrash,
  HiUserAdd,
  HiBadgeCheck,
  HiFilter,
  HiDownload,
  HiChevronLeft,
  HiChevronRight,
  HiChevronDown,
  HiChevronUp,
} from 'react-icons/hi'
import InstrumentIcon from '../../../components/InstrumentIcon/InstrumentIcon'
import MemberEditModal from '../../../components/MemberEditModal/MemberEditModal'
import AddMemberModal from '../../../components/AddMemberModal/AddMemberModal'
import TenureMedal, { getTenureTier } from '../../../components/TenureMedal/TenureMedal'
import '../../../components/TenureMedal/TenureMedal.scss'
import './MiembrosPage.scss'

function formatDate(str, locale = 'es') {
  if (!str) return ''
  try {
    return new Date(str).toLocaleDateString(locale === 'ca' ? 'ca-ES' : locale === 'en' ? 'en-GB' : 'es-ES', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return str
  }
}

function getInitials(name) {
  if (!name || typeof name !== 'string') return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }
  return (parts[0][0] || '?').toUpperCase()
}

function formatTenure(years, months, t) {
  if (years == null && months == null) return null
  if (years > 0 && months > 0) return t('membersPage.tenureYearsMonths', { years, months })
  if (years > 0) return t('membersPage.tenureYears', { count: years })
  if (months > 0) return t('membersPage.tenureMonths', { count: months })
  return t('membersPage.tenureMonths', { count: 1 })
}

function escapeCsvCell(value) {
  if (value == null || value === '') return ''
  const str = String(value)
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`
  return str
}

function exportMembersToCsv(members, t) {
  const headers = [
    t('membersPage.csvName'),
    t('membersPage.csvEmail'),
    t('membersPage.csvPhone'),
    t('membersPage.csvRole'),
    t('membersPage.csvStatus'),
    t('membersPage.csvInstruments'),
    t('membersPage.csvLevel'),
    t('membersPage.csvPaymentPercentage'),
    t('membersPage.csvMembershipSince'),
    t('membersPage.csvLeaveUntil'),
    t('membersPage.csvStageName'),
    t('membersPage.csvTenure'),
    t('membersPage.csvJoinedAt'),
  ]
  const rows = members.map((m) => {
    const roleLabel = m.role === 'owner' ? t('membersPage.roleOwner') : m.role === 'admin' ? t('membersPage.roleAdmin') : t('membersPage.roleMember')
    const statusLabel = m.status === 'active' ? t('membersPage.statusActive') : m.status === 'inactive' ? t('membersPage.statusInactive') : t('membersPage.statusOnLeave')
    const levelLabel = m.level === 'amateur' ? t('membersPage.levelAmateur') : m.level === 'amateur_plus' ? t('membersPage.levelAmateurPlus') : (m.level === 'profesional' || m.level === 'professional') ? t('membersPage.levelProfesional') : m.level || ''
    const instrumentsStr = (m.instruments || []).map((i) => `${i.name}${i.is_primary ? ' ★' : ''}`).join('; ')
    const tenureStr = formatTenure(m.tenure_years, m.tenure_months, t) || ''
    return [
      escapeCsvCell(m.name),
      escapeCsvCell(m.email),
      escapeCsvCell(m.phone),
      escapeCsvCell(roleLabel),
      escapeCsvCell(statusLabel),
      escapeCsvCell(instrumentsStr),
      escapeCsvCell(levelLabel),
      escapeCsvCell(`${m.payment_percentage ?? 100}%`),
      escapeCsvCell(m.membership_since),
      escapeCsvCell(m.leave_until),
      escapeCsvCell(m.stage_name),
      escapeCsvCell(tenureStr),
      escapeCsvCell(m.joined_at),
    ]
  })
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n')
  const bom = '\uFEFF'
  const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `miembros-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function MiembrosPage() {
  const { t, i18n } = useTranslation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const [data, setData] = useState({ summary: { active: 0, inactive: 0, on_leave: 0 }, members: [] })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [editingMember, setEditingMember] = useState(null)
  const [showAddMemberModal, setShowAddMemberModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [instruments, setInstruments] = useState([])
  const [filterNameInput, setFilterNameInput] = useState('')
  const [filterName, setFilterName] = useState('')
  const [filterInstrument, setFilterInstrument] = useState('')
  const [filterTenure, setFilterTenure] = useState('')
  const [perPage, setPerPage] = useState(50)
  const [page, setPage] = useState(1)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [summaryIndex, setSummaryIndex] = useState(0)
  const filterNameDebounce = useRef(null)

  const isAdmin = ['admin', 'owner'].includes(currentAssociation?.role)
  const pagination = data.pagination

  useEffect(() => {
    if (token) {
      fetchInstruments(token).then(setInstruments).catch(() => setInstruments([]))
    }
  }, [token])

  const loadMembers = (opts = {}) => {
    if (!currentAssociation || !token) return
    setLoading(true)
    setError('')
    const params = {
      per_page: opts.per_page ?? perPage,
      page: opts.page ?? page,
      name: filterName.trim() || undefined,
      instrument_id: filterInstrument || undefined,
      tenure: filterTenure || undefined,
    }
    fetchMembers(token, currentAssociation.slug, params)
      .then(setData)
      .catch((err) => {
        setError(err.message)
        setData({ summary: { active: 0, inactive: 0, on_leave: 0 }, members: [], pagination: null })
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (filterNameDebounce.current) clearTimeout(filterNameDebounce.current)
    filterNameDebounce.current = setTimeout(() => setFilterName(filterNameInput), 350)
    return () => {
      if (filterNameDebounce.current) clearTimeout(filterNameDebounce.current)
    }
  }, [filterNameInput])

  useEffect(() => {
    setPage(1)
  }, [filterName, filterInstrument, filterTenure, perPage])

  useEffect(() => {
    if (currentAssociation && token) {
      loadMembers({ page, per_page: perPage })
    }
  }, [currentAssociation?.id, currentAssociation?.slug, token, page, perPage, filterName, filterInstrument, filterTenure])

  const { summary, members } = data
  const displayedMembers = members

  const getStatusLabel = (status) => {
    if (status === 'active') return t('membersPage.statusActive')
    if (status === 'inactive') return t('membersPage.statusInactive')
    if (status === 'on_leave') return t('membersPage.statusOnLeave')
    return status
  }

  const handleEdit = (member) => {
    setModalError('')
    setEditingMember(member)
  }

  const handleCloseModal = () => {
    setEditingMember(null)
    setModalError('')
  }

  const handleSaveMember = async (formData) => {
    if (!token || !currentAssociation || !editingMember) return
    setModalLoading(true)
    setModalError('')
    try {
      await updateMember(token, currentAssociation.slug, editingMember.id, formData)
      setSuccessMsg(t('membersPage.updateSuccess'))
      setTimeout(() => setSuccessMsg(''), 3000)
      handleCloseModal()
      loadMembers()
    } catch (err) {
      setModalError(err.message)
    } finally {
      setModalLoading(false)
    }
  }

  const handleDelete = async (member) => {
    if (!token || !currentAssociation || !window.confirm(t('membersPage.deleteConfirm', { name: member.name }))) return
    setError('')
    try {
      await deleteMember(token, currentAssociation.slug, member.id)
      setSuccessMsg(t('membersPage.deleteSuccess'))
      setTimeout(() => setSuccessMsg(''), 3000)
      loadMembers()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="miembros-page">
      {error && <div className="miembros-error">{error}</div>}
      {successMsg && <div className="miembros-success">{successMsg}</div>}

      {loading ? (
        <div className="miembros-loading">
          <div className="miembros-loading-summary">
            {[1, 2, 3].map((i) => (
              <div key={i} className="miembros-loading-card" />
            ))}
          </div>
          <div className="miembros-loading-list">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="miembros-loading-member" />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="miembros-summary-wrap">
            <button
              type="button"
              className="miembros-summary-carousel-btn"
              onClick={() => setSummaryIndex((i) => (i <= 0 ? 2 : i - 1))}
              aria-label={t('membersPage.summaryPrev')}
            >
              <HiChevronLeft />
            </button>
            <div className="miembros-summary-viewport">
              <div
                className="miembros-summary-track"
                style={{ transform: `translateX(-${summaryIndex * (100 / 3)}%)` }}
              >
                <div className="miembros-summary-card miembros-summary-card--active">
                <div className="miembros-summary-icon">
                  <HiUserGroup />
                </div>
                <div className="miembros-summary-content">
                  <span className="miembros-summary-value">{summary.active}</span>
                  <span className="miembros-summary-label">{t('membersPage.active')}</span>
                </div>
              </div>
              <div className="miembros-summary-card miembros-summary-card--inactive">
                <div className="miembros-summary-icon">
                  <HiBan />
                </div>
                <div className="miembros-summary-content">
                  <span className="miembros-summary-value">{summary.inactive}</span>
                  <span className="miembros-summary-label">{t('membersPage.inactive')}</span>
                </div>
              </div>
              <div className="miembros-summary-card miembros-summary-card--leave">
                <div className="miembros-summary-icon">
                  <HiPause />
                </div>
                <div className="miembros-summary-content">
                  <span className="miembros-summary-value">{summary.on_leave}</span>
                  <span className="miembros-summary-label">{t('membersPage.onLeave')}</span>
                </div>
              </div>
            </div>
            </div>
            <button
              type="button"
              className="miembros-summary-carousel-btn"
              onClick={() => setSummaryIndex((i) => (i >= 2 ? 0 : i + 1))}
              aria-label={t('membersPage.summaryNext')}
            >
              <HiChevronRight />
            </button>
          </div>

          <div className="miembros-toolbar">
            <div className="miembros-toolbar-actions">
              {isAdmin && (
                <button
                  type="button"
                  className="miembros-add-btn"
                  onClick={() => setShowAddMemberModal(true)}
                >
                  <HiUserAdd aria-hidden />
                  <span>{t('membersPage.addMember')}</span>
                </button>
              )}
              {members.length > 0 && (
                <button
                  type="button"
                  className="miembros-export-btn"
                  onClick={async () => {
                    const { members: allMembers } = await fetchMembers(token, currentAssociation.slug, {
                      per_page: 'all',
                      name: filterNameInput.trim() || undefined,
                      instrument_id: filterInstrument || undefined,
                      tenure: filterTenure || undefined,
                    })
                    exportMembersToCsv(allMembers, t)
                  }}
                  title={t('membersPage.exportCsv')}
                >
                  <HiDownload aria-hidden />
                  <span>{t('membersPage.exportCsv')}</span>
                </button>
              )}
            </div>
            {members.length > 0 && (
              <div className="miembros-filters-wrap">
                <button
                  type="button"
                  className={`miembros-filters-toggle ${(filterNameInput || filterInstrument || filterTenure) ? 'has-active' : ''}`}
                  onClick={() => setFiltersOpen((o) => !o)}
                  aria-expanded={filtersOpen}
                  aria-controls="miembros-filters-panel"
                >
                  <HiFilter className="miembros-filters-icon" aria-hidden />
                  <span>{filtersOpen ? t('membersPage.hideFilters') : t('membersPage.showFilters')}</span>
                  {filtersOpen ? <HiChevronUp aria-hidden /> : <HiChevronDown aria-hidden />}
                </button>
                <div id="miembros-filters-panel" className={`miembros-filters ${filtersOpen ? 'is-open' : ''}`}>
                <input
                  type="text"
                  className="miembros-filter-input"
                  placeholder={t('membersPage.filterByName')}
                  value={filterNameInput}
                  onChange={(e) => setFilterNameInput(e.target.value)}
                  aria-label={t('membersPage.filterByName')}
                />
                <select
                  className="miembros-filter-select"
                  value={filterInstrument}
                  onChange={(e) => setFilterInstrument(e.target.value)}
                  aria-label={t('membersPage.filterByInstrument')}
                >
                  <option value="">{t('membersPage.filterInstrumentAll')}</option>
                  {instruments.map((inst) => (
                    <option key={inst.id} value={inst.id}>{inst.name}</option>
                  ))}
                </select>
                <select
                  className="miembros-filter-select"
                  value={filterTenure}
                  onChange={(e) => setFilterTenure(e.target.value)}
                  aria-label={t('membersPage.filterByTenure')}
                >
                  <option value="">{t('membersPage.filterTenureAll')}</option>
                  <option value="bronze">{t('membersPage.tenureBadge.bronze')}</option>
                  <option value="silver">{t('membersPage.tenureBadge.silver')}</option>
                  <option value="gold">{t('membersPage.tenureBadge.gold')}</option>
                  <option value="platinum">{t('membersPage.tenureBadge.platinum')}</option>
                </select>
                {(filterNameInput || filterInstrument || filterTenure) && (
                  <button
                    type="button"
                    className="miembros-filter-clear"
                    onClick={() => {
                      setFilterNameInput('')
                      setFilterName('')
                      setFilterInstrument('')
                      setFilterTenure('')
                    }}
                  >
                    {t('membersPage.filterClear')}
                  </button>
                )}
                </div>
              </div>
            )}
          </div>

          {members.length === 0 && (filterName || filterInstrument || filterTenure) ? (
            <div className="miembros-empty miembros-empty--filtered">
              <p className="miembros-empty-title">{t('membersPage.filterNoResults')}</p>
              <p className="miembros-empty-desc">{t('membersPage.filterNoResultsDesc')}</p>
              <button
                type="button"
                className="miembros-filter-clear miembros-filter-clear--block"
                onClick={() => {
                  setFilterNameInput('')
                  setFilterName('')
                  setFilterInstrument('')
                  setFilterTenure('')
                }}
              >
                {t('membersPage.filterClear')}
              </button>
            </div>
          ) : members.length === 0 ? (
            <div className="miembros-empty">
              <div className="miembros-empty-icon">
                <HiUserAdd aria-hidden />
              </div>
              <p className="miembros-empty-title">{t('membersPage.emptyTitle')}</p>
              <p className="miembros-empty-desc">{t('membersPage.empty')}</p>
            </div>
          ) : (
            <>
            <div className="miembros-list">
              {displayedMembers.map((member) => (
                <article key={member.id} className="miembros-card">
                  <div className="miembros-card-row miembros-card-row--primary">
                    <div className="miembros-card-identity">
                      <div className="miembros-card-avatar" aria-hidden>
                        {getInitials(member.name)}
                      </div>
                      <div className="miembros-card-identity-text">
                        <h3 className="miembros-card-name">{member.name}</h3>
                        <div className="miembros-card-badges">
                          <span className={`miembros-role miembros-role--${member.role === 'owner' ? 'owner' : member.role}`}>
                            {member.role === 'owner' ? t('membersPage.roleOwner') : member.role === 'admin' ? t('membersPage.roleAdmin') : t('membersPage.roleMember')}
                          </span>
                          <span className={`miembros-status miembros-status--${member.status}`}>
                            {getStatusLabel(member.status)}
                            {member.status === 'on_leave' && member.leave_until && (
                              <>
                                {' · '}
                                <span className="miembros-status-date">
                                  {t('membersPage.leaveUntil', { date: formatDate(member.leave_until, i18n.language) })}
                                </span>
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                    {member.instruments?.length > 0 && (
                      <div className="miembros-card-instruments">
                        {member.instruments.map((i) => (
                          <span key={i.id} className={`miembros-instrument-tag ${i.is_primary ? 'is-primary' : ''}`}>
                            <InstrumentIcon family={i.family} className="miembros-instrument-tag-icon" />
                            {i.name}
                            {i.is_primary && ' ★'}
                          </span>
                        ))}
                      </div>
                    )}
                    {(member.tenure_years != null || member.tenure_months != null) && (
                      <div className="miembros-card-tenure">
                        <TenureMedal
                          years={member.tenure_years}
                          months={member.tenure_months}
                          size={28}
                          title={`${t('membersPage.tenureBadge.' + getTenureTier(member.tenure_years, member.tenure_months) + '')} · ${formatTenure(member.tenure_years, member.tenure_months, t)}`}
                        />
                        <span className="miembros-card-tenure-text">
                          {formatTenure(member.tenure_years, member.tenure_months, t)}
                        </span>
                      </div>
                    )}
                    {isAdmin && (
                      <div className="miembros-card-actions">
                        <button
                          type="button"
                          className="miembros-action-btn miembros-action-btn--edit"
                          onClick={() => handleEdit(member)}
                          title={t('membersPage.edit')}
                          aria-label={t('membersPage.edit')}
                        >
                          <HiPencil />
                        </button>
                        <button
                          type="button"
                          className="miembros-action-btn miembros-action-btn--delete"
                          onClick={() => handleDelete(member)}
                          title={t('membersPage.delete')}
                          aria-label={t('membersPage.delete')}
                        >
                          <HiTrash />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="miembros-card-row miembros-card-row--secondary">
                    <div className="miembros-card-detail">
                      <HiMail className="miembros-card-detail-icon" aria-hidden />
                      <span>{member.email}</span>
                    </div>
                    {member.phone && (
                      <>
                        <span className="miembros-card-detail-sep" aria-hidden>·</span>
                        <div className="miembros-card-detail">
                          <HiPhone className="miembros-card-detail-icon" aria-hidden />
                          <span>{member.phone}</span>
                        </div>
                      </>
                    )}
                    {member.level && (
                      <>
                        <span className="miembros-card-detail-sep" aria-hidden>·</span>
                        <div className="miembros-card-detail">
                          <HiBadgeCheck className="miembros-card-detail-icon" aria-hidden />
                          <span>{member.level === 'amateur' ? t('membersPage.levelAmateur') : member.level === 'amateur_plus' ? t('membersPage.levelAmateurPlus') : t('membersPage.levelProfesional')}</span>
                        </div>
                      </>
                    )}
                    <span className="miembros-card-detail-sep" aria-hidden>·</span>
                    <div className="miembros-card-detail">
                      <span className="miembros-card-detail-label">{t('membersPage.paymentPercentage')}:</span>
                      <span className="miembros-card-payment-badge">{(member.payment_percentage ?? 100)}%</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {pagination && (
              <div className="miembros-pagination">
                <div className="miembros-pagination-per-page">
                  <label htmlFor="miembros-per-page">{t('membersPage.perPage')}</label>
                  <select
                    id="miembros-per-page"
                    className="miembros-filter-select"
                    value={perPage}
                    onChange={(e) => setPerPage(Number(e.target.value))}
                  >
                    <option value={15}>15</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={200}>200</option>
                    <option value={500}>500</option>
                  </select>
                </div>
                <div className="miembros-pagination-info">
                  {t('membersPage.paginationInfo', {
                    from: pagination.from ?? 0,
                    to: pagination.to ?? 0,
                    total: pagination.total ?? 0,
                  })}
                </div>
                <div className="miembros-pagination-nav">
                  <button
                    type="button"
                    className="miembros-pagination-btn"
                    disabled={pagination.current_page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label={t('membersPage.prevPage')}
                  >
                    <HiChevronLeft />
                  </button>
                  <span className="miembros-pagination-pages">
                    {pagination.current_page} / {pagination.last_page}
                  </span>
                  <button
                    type="button"
                    className="miembros-pagination-btn"
                    disabled={pagination.current_page >= pagination.last_page}
                    onClick={() => setPage((p) => Math.min(pagination.last_page, p + 1))}
                    aria-label={t('membersPage.nextPage')}
                  >
                    <HiChevronRight />
                  </button>
                </div>
              </div>
            )}
            </>
          )}
        </>
      )}

      {showAddMemberModal && (
        <AddMemberModal
          association={currentAssociation}
          onClose={() => setShowAddMemberModal(false)}
          token={token}
          onSuccess={() => {
            setSuccessMsg(t('membersPage.createSuccess', 'Miembro creado correctamente.'))
            setTimeout(() => setSuccessMsg(''), 3000)
            loadMembers()
          }}
        />
      )}
      {editingMember && (
        <MemberEditModal
          member={editingMember}
          onClose={handleCloseModal}
          onSave={handleSaveMember}
          loading={modalLoading}
          error={modalError}
          token={token}
        />
      )}
    </div>
  )
}
