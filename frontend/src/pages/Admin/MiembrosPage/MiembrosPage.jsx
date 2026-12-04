import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { fetchMembers } from '../../../services/associations/associationService'
import { MEMBER_SORTS, MEMBER_STATUSES, PER_PAGE_OPTIONS, useMembers } from '../../../hooks/useMembers'
import {
  IconBadgeCheck,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconDownload,
  IconEdit,
  IconFilter,
  IconMail,
  IconPhone,
  IconSearch,
  IconTrash,
  IconUserAdd,
} from '../../../components/icons'
import InstrumentIcon from '../../../components/InstrumentIcon/InstrumentIcon'
import MemberEditModal from '../../../components/MemberEditModal/MemberEditModal'
import AddMemberModal from '../../../components/AddMemberModal/AddMemberModal'
import TenureMedal from '../../../components/TenureMedal/TenureMedal'
import { formatTenure, getTenureTier } from '../../../utils/tenure'
import '../../../components/TenureMedal/TenureMedal.scss'
import { useScrollRestoration } from '../../../hooks/useScrollRestoration'
import { roleLabelKey } from '../../../utils/roles'
import { compareInstruments } from '../../../utils/instrumentOrder'
import './MiembrosPage.scss'

const TENURE_TIERS = ['bronze', 'silver', 'gold', 'platinum']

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

function getInitials(member) {
  const first = member.first_name?.trim()?.[0]
  const last = member.last_name?.trim()?.[0]
  if (first && last) return (first + last).toUpperCase()
  const parts = (member.name || '').trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  return (parts[0]?.[0] || '?').toUpperCase()
}

/** Ordenando por apellidos (o por sección) se muestra "Apellidos, Nombre", como en los listados de la banda. */
function displayName(member, sort) {
  if ((sort === 'last_name' || sort === 'instrument') && member.last_name && member.first_name) {
    return `${member.last_name}, ${member.first_name}`
  }
  return member.name
}

function levelLabel(level, t) {
  if (level === 'amateur') return t('membersPage.levelAmateur')
  if (level === 'amateur_plus') return t('membersPage.levelAmateurPlus')
  if (level === 'profesional' || level === 'professional') return t('membersPage.levelProfesional')
  return level || ''
}

function statusLabel(status, t) {
  if (status === 'active') return t('membersPage.statusActive')
  if (status === 'inactive') return t('membersPage.statusInactive')
  if (status === 'on_leave') return t('membersPage.statusOnLeave')
  return status
}

function escapeCsvCell(value) {
  if (value == null || value === '') return ''
  const str = String(value)
  if (/[",\n\r;]/.test(str)) return `"${str.replace(/"/g, '""')}"`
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
  const rows = members.map((m) => [
    m.name,
    m.email,
    m.phone,
    t(roleLabelKey(m.role)),
    statusLabel(m.status, t),
    (m.instruments || []).map((i) => `${i.name}${i.is_primary ? ' ★' : ''}`).join('; '),
    levelLabel(m.level, t),
    `${m.payment_percentage ?? 100}%`,
    m.membership_since,
    m.leave_until,
    m.stage_name,
    formatTenure(m.tenure_years, m.tenure_months, t) || '',
    m.joined_at,
  ].map(escapeCsvCell))
  const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `miembros-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function primaryInstrument(member) {
  const list = member.instruments || []
  return list.find((i) => i.is_primary) || list[0] || null
}

/** Inicial para el índice alfabético, sin acentos ("Á" y "À" van con la "A"). */
function initialOf(text) {
  const letter = (text || '').trim().normalize('NFD').replace(/[̀-ͯ]/g, '').charAt(0).toUpperCase()
  return /[A-Z]/.test(letter) ? letter : '#'
}

/**
 * Divide el listado en bloques cortos según el orden elegido: por letra (apellidos
 * o nombre), por sección (instrumento) o por medalla (antigüedad). Así las dos
 * columnas se leen de arriba abajo dentro de cada bloque sin columnas eternas.
 * Se respeta el orden en que llegan del servidor.
 */
function groupMembers(members, sort, t) {
  const groups = new Map()
  for (const member of members) {
    let group
    if (sort === 'instrument') {
      const inst = primaryInstrument(member)
      group = inst
        ? { key: `i${inst.id}`, title: inst.name, family: inst.family ?? null, instrument: inst.name }
        : { key: 'none', title: t('membersPage.noInstrument') }
    } else if (sort === 'tenure') {
      const hasTenure = member.tenure_years != null || member.tenure_months != null
      const tier = hasTenure ? getTenureTier(member.tenure_years, member.tenure_months) : null
      group = tier
        ? { key: `t-${tier}`, title: t(`membersPage.tenureBadge.${tier}`) }
        : { key: 't-none', title: t('membersPage.noTenure') }
    } else {
      const letter = initialOf(sort === 'first_name' ? member.first_name || member.name : member.last_name || member.name)
      group = { key: `l-${letter}`, title: letter, isLetter: true }
    }
    if (!groups.has(group.key)) groups.set(group.key, { ...group, members: [] })
    groups.get(group.key).members.push(member)
  }
  const list = [...groups.values()]
  // Las secciones siguen el orden de la banda (percusión, tuba, bombardino…), no el alfabético.
  if (sort === 'instrument') {
    list.sort((a, b) => compareInstruments(a.instrument && { name: a.instrument, family: a.family }, b.instrument && { name: b.instrument, family: b.family }))
  }
  return list
}

function MemberRow({ member, sort, groupInstrument, isAdmin, onEdit, onDelete }) {
  const { t, i18n } = useTranslation()
  const name = displayName(member, sort)
  const tenureText = formatTenure(member.tenure_years, member.tenure_months, t)
  const hasTenure = member.tenure_years != null || member.tenure_months != null
  const payment = member.payment_percentage ?? 100
  // Dentro de su sección no hace falta repetir el instrumento si es el único.
  const instruments = (member.instruments || []).filter(
    (i) => !(groupInstrument && member.instruments.length === 1 && i.name === groupInstrument),
  )
  const sortedInstruments = [...instruments].sort((a, b) => Number(b.is_primary) - Number(a.is_primary))

  return (
    <li className={`miembros-row miembros-row--${member.status}`}>
      <div className="miembros-row-avatar" aria-hidden>{getInitials(member)}</div>

      <div className="miembros-row-body">
        <div className="miembros-row-line">
          {isAdmin ? (
            <button
              type="button"
              className="miembros-row-name miembros-row-name--button"
              onClick={() => onEdit(member)}
              aria-label={t('membersPage.editNamed', { name: member.name })}
            >
              {name}
            </button>
          ) : (
            <span className="miembros-row-name">{name}</span>
          )}
          {member.role !== 'member' && (
            <span className={`miembros-role miembros-role--${member.role}`}>{t(roleLabelKey(member.role))}</span>
          )}
          {member.status !== 'active' && (
            <span className={`miembros-status miembros-status--${member.status}`}>
              {statusLabel(member.status, t)}
              {member.status === 'on_leave' && member.leave_until && (
                <span className="miembros-status-date">
                  {' · '}
                  {t('membersPage.leaveUntil', { date: formatDate(member.leave_until, i18n.language) })}
                </span>
              )}
            </span>
          )}
        </div>

        <div className="miembros-row-meta">
          {sortedInstruments.length > 0 && (
            <span className="miembros-row-instruments">
              {sortedInstruments.map((i, idx) => (
                <span key={i.id} className={`miembros-row-instrument ${i.is_primary ? 'is-primary' : ''}`}>
                  {idx === 0 && <InstrumentIcon family={i.family} className="miembros-row-instrument-icon" />}
                  {i.name}
                  {idx < sortedInstruments.length - 1 && ','}
                </span>
              ))}
            </span>
          )}
          {member.email && (
            <a className="miembros-row-link" href={`mailto:${member.email}`} title={member.email}>
              <IconMail className="miembros-row-meta-icon" aria-hidden />
              <span className="miembros-row-ellipsis">{member.email}</span>
            </a>
          )}
          {member.phone && (
            <a className="miembros-row-link" href={`tel:${member.phone.replace(/\s+/g, '')}`}>
              <IconPhone className="miembros-row-meta-icon" aria-hidden />
              <span>{member.phone}</span>
            </a>
          )}
          {member.level && (
            <span className="miembros-row-meta-item">
              <IconBadgeCheck className="miembros-row-meta-icon" aria-hidden />
              {levelLabel(member.level, t)}
            </span>
          )}
          {payment !== 100 && (
            <span className="miembros-row-meta-item miembros-row-meta-item--payment">
              {t('membersPage.paymentShort', { value: payment })}
            </span>
          )}
        </div>
      </div>

      {hasTenure && (
        <span className="miembros-row-tenure" title={`${t(`membersPage.tenureBadge.${getTenureTier(member.tenure_years, member.tenure_months)}`)} · ${tenureText}`}>
          <TenureMedal years={member.tenure_years} months={member.tenure_months} size={18} />
          <span className="miembros-row-tenure-text">{tenureText}</span>
        </span>
      )}

      {isAdmin && (
        <div className="miembros-row-actions">
          <button
            type="button"
            className="miembros-action-btn miembros-action-btn--edit"
            onClick={() => onEdit(member)}
            title={t('membersPage.edit')}
            aria-label={t('membersPage.editNamed', { name: member.name })}
          >
            <IconEdit aria-hidden />
          </button>
          <button
            type="button"
            className="miembros-action-btn miembros-action-btn--delete"
            onClick={() => onDelete(member)}
            title={t('membersPage.delete')}
            aria-label={t('membersPage.deleteNamed', { name: member.name })}
          >
            <IconTrash aria-hidden />
          </button>
        </div>
      )}
    </li>
  )
}

export default function MiembrosPage() {
  const { t } = useTranslation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const searchRef = useRef(null)
  const resultsRef = useRef(null)

  const {
    members,
    summary,
    instruments,
    pagination,
    initialLoading,
    refreshing,
    error,
    dismissError,
    filters,
    filterNameInput,
    setFilterNameInput,
    clearName,
    filterStatus,
    setFilterStatus,
    filterInstrument,
    setFilterInstrument,
    filterTenure,
    setFilterTenure,
    sort,
    setSort,
    hasFilters,
    clearFilters,
    setPage,
    perPage,
    setPerPage,
    editingMember,
    modalLoading,
    modalError,
    successMsg,
    notifySuccess,
    loadMembers,
    handleEdit,
    handleCloseModal,
    handleSaveMember,
    handleDelete,
    addMemberOpen,
    openAddMember,
    closeAddMember,
  } = useMembers(currentAssociation, token, t)
  useScrollRestoration(!initialLoading)

  const isAdmin = ['admin', 'owner'].includes(currentAssociation?.role)
  const totalMembers = summary.active + summary.inactive + summary.on_leave
  const total = pagination?.total ?? members.length
  const lastPage = pagination?.last_page ?? 1
  const currentPage = pagination?.current_page ?? 1

  // Filtros secundarios (instrumento y antigüedad) para el contador del botón en móvil.
  const secondaryFilterCount = [filterInstrument, filterTenure].filter(Boolean).length
  // Todos los filtros que "Limpiar filtros" quita (el orden no es un filtro y se mantiene).
  const activeFilterCount = [filters.name, filterStatus, filterInstrument, filterTenure].filter(Boolean).length

  // "/" enfoca el buscador (como en GitHub o Gmail), salvo si ya se está escribiendo.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const tag = document.activeElement?.tagName
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || document.activeElement?.isContentEditable) return
      if (document.querySelector('[aria-modal="true"]')) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const goToPage = (value) => {
    setPage(value)
    // Al cambiar de página se vuelve al principio del listado y se anuncia el cambio.
    requestAnimationFrame(() => {
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      resultsRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
      resultsRef.current?.focus({ preventScroll: true })
    })
  }

  const handleExport = async () => {
    setExporting(true)
    setExportError('')
    try {
      const { members: allMembers } = await fetchMembers(token, currentAssociation.slug, { ...filters, per_page: 'all' })
      exportMembersToCsv(allMembers, t)
    } catch {
      setExportError(t('membersPage.exportError'))
    } finally {
      setExporting(false)
    }
  }

  const groups = groupMembers(members, sort, t)
  const instrumentName = instruments.find((i) => String(i.id) === String(filterInstrument))?.name
  const activeChips = [
    filters.name && {
      key: 'name',
      label: t('membersPage.chipSearch', { value: filters.name }),
      onRemove: clearName,
    },
    filterInstrument && {
      key: 'instrument',
      label: instrumentName || t('membersPage.instruments'),
      onRemove: () => setFilterInstrument(''),
    },
    filterTenure && {
      key: 'tenure',
      label: t(`membersPage.tenureBadge.${filterTenure}`),
      onRemove: () => setFilterTenure(''),
    },
  ].filter(Boolean)

  const statusTabs = [
    { value: '', label: t('membersPage.statusAll'), count: totalMembers },
    ...MEMBER_STATUSES.map((value) => ({
      value,
      label: value === 'active' ? t('membersPage.active') : value === 'on_leave' ? t('membersPage.onLeave') : t('membersPage.inactive'),
      count: summary[value] ?? 0,
    })),
  ]

  if (initialLoading) {
    return (
      <div className="miembros-page" aria-busy="true">
        <span className="miembros-sr-only" role="status">{t('common.loading')}</span>
        <div className="miembros-loading">
          <div className="miembros-loading-tabs" />
          <div className="miembros-loading-toolbar" />
          <div className="miembros-loading-list">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="miembros-loading-member" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="miembros-page">
      {error && (
        <div className="miembros-alert miembros-alert--error" role="alert">
          <span>{error}</span>
          <button type="button" className="miembros-alert-close" onClick={dismissError} aria-label={t('common.close')}>
            <IconClose aria-hidden />
          </button>
        </div>
      )}
      <div className="miembros-sr-live" role="status" aria-live="polite">
        {successMsg && <div className="miembros-alert miembros-alert--success">{successMsg}</div>}
      </div>

      {/* Estado: pestañas con recuento que además filtran */}
      <div className="miembros-status-tabs" role="group" aria-label={t('membersPage.statusFilterLabel')}>
        {statusTabs.map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            className={`miembros-status-tab miembros-status-tab--${tab.value || 'all'} ${filterStatus === tab.value ? 'is-active' : ''}`}
            aria-pressed={filterStatus === tab.value}
            onClick={() => setFilterStatus(tab.value)}
          >
            <span className="miembros-status-tab-dot" aria-hidden />
            <span className="miembros-status-tab-label">{tab.label}</span>
            <span className="miembros-status-tab-count">{tab.count}</span>
          </button>
        ))}
      </div>

      <div className="miembros-toolbar">
        <div className="miembros-toolbar-main">
          <div className="miembros-search">
            <label htmlFor="miembros-search-input" className="miembros-sr-only">{t('membersPage.searchLabel')}</label>
            <IconSearch className="miembros-search-icon" aria-hidden />
            <input
              ref={searchRef}
              id="miembros-search-input"
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              className="miembros-search-input"
              placeholder={t('membersPage.searchPlaceholder')}
              value={filterNameInput}
              onChange={(e) => setFilterNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && filterNameInput) {
                  e.preventDefault()
                  clearName()
                }
              }}
              aria-describedby="miembros-search-hint"
            />
            <span id="miembros-search-hint" className="miembros-search-kbd" aria-hidden={Boolean(filterNameInput)}>
              {!filterNameInput && <kbd title={t('membersPage.searchHint')}>/</kbd>}
              <span className="miembros-sr-only">{t('membersPage.searchHint')}</span>
            </span>
            {filterNameInput && (
              <button
                type="button"
                className="miembros-search-clear"
                onClick={() => {
                  clearName()
                  searchRef.current?.focus()
                }}
                aria-label={t('membersPage.searchClear')}
              >
                <IconClose aria-hidden />
              </button>
            )}
          </div>

          <button
            type="button"
            className={`miembros-filters-toggle ${secondaryFilterCount ? 'has-active' : ''}`}
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            aria-controls="miembros-filters-panel"
          >
            <IconFilter aria-hidden />
            <span>{t('membersPage.filters')}</span>
            {secondaryFilterCount > 0 && (
              <span className="miembros-filters-badge">
                {secondaryFilterCount}
                <span className="miembros-sr-only"> · {t('membersPage.filtersActive', { count: secondaryFilterCount })}</span>
              </span>
            )}
            <IconChevronDown className={`miembros-filters-chevron ${filtersOpen ? 'is-open' : ''}`} aria-hidden />
          </button>

          <div className="miembros-toolbar-actions">
            {totalMembers > 0 && (
              <button
                type="button"
                className="miembros-export-btn"
                onClick={handleExport}
                title={t('membersPage.exportCsv')}
                disabled={exporting || total === 0}
                aria-busy={exporting}
              >
                <IconDownload aria-hidden />
                <span className="miembros-btn-text">{exporting ? t('membersPage.exporting') : t('membersPage.exportCsv')}</span>
              </button>
            )}
            {isAdmin && (
              <button type="button" className="miembros-add-btn" onClick={openAddMember}>
                <IconUserAdd aria-hidden />
                <span>{t('membersPage.addMember')}</span>
              </button>
            )}
          </div>
        </div>

        <div id="miembros-filters-panel" className={`miembros-filters ${filtersOpen ? 'is-open' : ''}`}>
          <div className="miembros-field">
            <label htmlFor="miembros-filter-instrument">{t('membersPage.instruments')}</label>
            <select
              id="miembros-filter-instrument"
              className="miembros-select"
              value={filterInstrument}
              onChange={(e) => setFilterInstrument(e.target.value)}
            >
              <option value="">{t('membersPage.filterInstrumentAll')}</option>
              {instruments.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}{inst.count != null ? ` (${inst.count})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="miembros-field">
            <label htmlFor="miembros-filter-tenure">{t('membersPage.filterByTenure')}</label>
            <select
              id="miembros-filter-tenure"
              className="miembros-select"
              value={filterTenure}
              onChange={(e) => setFilterTenure(e.target.value)}
            >
              <option value="">{t('membersPage.filterTenureAll')}</option>
              {TENURE_TIERS.map((tier) => (
                <option key={tier} value={tier}>{t(`membersPage.tenureBadge.${tier}`)}</option>
              ))}
            </select>
          </div>
          <div className="miembros-field">
            <label htmlFor="miembros-sort">{t('membersPage.sortBy')}</label>
            <select
              id="miembros-sort"
              className="miembros-select"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              {MEMBER_SORTS.map((value) => (
                <option key={value} value={value}>{t(`membersPage.sort.${value}`)}</option>
              ))}
            </select>
          </div>
          <div className="miembros-field miembros-field--action">
            <button
              type="button"
              className="miembros-clear-btn"
              onClick={() => {
                clearFilters()
                searchRef.current?.focus()
              }}
              disabled={activeFilterCount === 0}
            >
              <IconClose aria-hidden />
              <span>{t('membersPage.filterClear')}</span>
              {activeFilterCount > 0 && (
                <span className="miembros-clear-btn-count">
                  {activeFilterCount}
                  <span className="miembros-sr-only"> · {t('membersPage.filtersActive', { count: activeFilterCount })}</span>
                </span>
              )}
            </button>
          </div>
        </div>

        {exportError && <p className="miembros-inline-error" role="alert">{exportError}</p>}
      </div>

      {(activeChips.length > 0 || hasFilters) && (
        <div className="miembros-chips">
          {activeChips.map((chip) => (
            <span key={chip.key} className="miembros-chip">
              <span>{chip.label}</span>
              <button
                type="button"
                className="miembros-chip-remove"
                onClick={chip.onRemove}
                aria-label={t('membersPage.chipRemove', { label: chip.label })}
              >
                <IconClose aria-hidden />
              </button>
            </span>
          ))}
          <button type="button" className="miembros-chips-clear" onClick={clearFilters}>
            {t('membersPage.filterClear')}
          </button>
        </div>
      )}

      <h2
        ref={resultsRef}
        tabIndex={-1}
        className="miembros-results"
        aria-live="polite"
        aria-atomic="true"
      >
        <span className="miembros-results-count">{t('membersPage.resultsCount', { count: total })}</span>
        {pagination && pagination.last_page > 1 && (
          <span className="miembros-results-range">
            {' · '}
            {t('membersPage.resultsRange', { from: pagination.from ?? 0, to: pagination.to ?? 0, total })}
          </span>
        )}
        {refreshing && (
          <span className="miembros-results-updating">
            <span className="miembros-spinner" aria-hidden />
            {t('membersPage.updating')}
          </span>
        )}
      </h2>

      {members.length === 0 && hasFilters ? (
        <div className="miembros-empty miembros-empty--filtered">
          <p className="miembros-empty-title">{t('membersPage.filterNoResults')}</p>
          <p className="miembros-empty-desc">
            {filters.name
              ? t('membersPage.filterNoResultsSearch', { value: filters.name })
              : t('membersPage.filterNoResultsDesc')}
          </p>
          <button type="button" className="miembros-chips-clear miembros-chips-clear--block" onClick={clearFilters}>
            {t('membersPage.filterClear')}
          </button>
        </div>
      ) : members.length === 0 ? (
        <div className="miembros-empty">
          <div className="miembros-empty-icon">
            <IconUserAdd aria-hidden />
          </div>
          <p className="miembros-empty-title">{t('membersPage.emptyTitle')}</p>
          <p className="miembros-empty-desc">{t('membersPage.empty')}</p>
          {isAdmin && (
            <button type="button" className="miembros-add-btn" onClick={openAddMember}>
              <IconUserAdd aria-hidden />
              <span>{t('membersPage.addMember')}</span>
            </button>
          )}
        </div>
      ) : (
        <>
          <div className={`miembros-list-wrap ${refreshing ? 'is-refreshing' : ''}`} aria-busy={refreshing}>
            {groups.map((group) => (
              <section key={group.key} className={`miembros-group ${group.isLetter ? 'miembros-group--letter' : ''}`} aria-labelledby={group.title ? `miembros-group-${group.key}` : undefined}>
                {group.title && (
                  <h3 id={`miembros-group-${group.key}`} className="miembros-group-title">
                    {group.instrument && <InstrumentIcon family={group.family} className="miembros-group-icon" />}
                    <span>{group.title}</span>
                    <span className="miembros-group-count">{group.members.length}</span>
                  </h3>
                )}
                <ul className="miembros-list" aria-label={group.title || t('membersPage.listLabel')}>
                  {group.members.map((member) => (
                    <MemberRow
                      key={member.id}
                      member={member}
                      sort={sort}
                      groupInstrument={group.instrument}
                      isAdmin={isAdmin}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {pagination && (
            <nav className="miembros-pagination" aria-label={t('membersPage.pageOf', { page: currentPage, pages: lastPage })}>
              <div className="miembros-pagination-nav">
                <button
                  type="button"
                  className="miembros-pagination-btn"
                  disabled={currentPage <= 1}
                  onClick={() => goToPage(1)}
                  aria-label={t('membersPage.firstPage')}
                  title={t('membersPage.firstPage')}
                >
                  <IconChevronLeft aria-hidden />
                  <IconChevronLeft aria-hidden className="miembros-pagination-double" />
                </button>
                <button
                  type="button"
                  className="miembros-pagination-btn"
                  disabled={currentPage <= 1}
                  onClick={() => goToPage(currentPage - 1)}
                  aria-label={t('membersPage.prevPage')}
                  title={t('membersPage.prevPage')}
                >
                  <IconChevronLeft aria-hidden />
                </button>
                <span className="miembros-pagination-pages" aria-current="page">
                  {t('membersPage.pageOf', { page: currentPage, pages: lastPage })}
                </span>
                <button
                  type="button"
                  className="miembros-pagination-btn"
                  disabled={currentPage >= lastPage}
                  onClick={() => goToPage(currentPage + 1)}
                  aria-label={t('membersPage.nextPage')}
                  title={t('membersPage.nextPage')}
                >
                  <IconChevronRight aria-hidden />
                </button>
                <button
                  type="button"
                  className="miembros-pagination-btn"
                  disabled={currentPage >= lastPage}
                  onClick={() => goToPage(lastPage)}
                  aria-label={t('membersPage.lastPage')}
                  title={t('membersPage.lastPage')}
                >
                  <IconChevronRight aria-hidden />
                  <IconChevronRight aria-hidden className="miembros-pagination-double" />
                </button>
              </div>
              <div className="miembros-pagination-per-page">
                <label htmlFor="miembros-per-page">{t('membersPage.perPageLabel')}</label>
                <select
                  id="miembros-per-page"
                  className="miembros-select miembros-select--compact"
                  value={perPage}
                  onChange={(e) => setPerPage(Number(e.target.value))}
                >
                  {PER_PAGE_OPTIONS.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            </nav>
          )}
        </>
      )}

      {addMemberOpen && (
        <AddMemberModal
          association={currentAssociation}
          onClose={closeAddMember}
          token={token}
          onSuccess={() => {
            notifySuccess(t('membersPage.createSuccess'))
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
