import { useState, useEffect, useRef, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import DatePicker from 'react-datepicker'
import { es, enUS, ca } from 'date-fns/locale'
import { format, parseISO, isValid } from 'date-fns'
import {
  HiX,
  HiStar,
  HiUser,
  HiMail,
  HiPhone,
  HiBadgeCheck,
  HiCollection,
  HiShieldCheck,
  HiStatusOnline,
  HiCalendar,
} from 'react-icons/hi'
import InstrumentIcon from '../InstrumentIcon/InstrumentIcon'
import { fetchInstruments } from '../../services/instruments/instrumentService'
import 'react-datepicker/dist/react-datepicker.css'
import './MemberEditModal.scss'

const LOCALE_MAP = { es, en: enUS, ca }

export default function MemberEditModal({ member, onClose, onSave, onCreate, loading, error, token, embedded }) {
  const isCreate = !member
  const { t, i18n } = useTranslation()
  const dateLocale = LOCALE_MAP[i18n.language] || es

  const toDate = (str) => {
    if (!str) return null
    const d = typeof str === 'string' ? parseISO(str) : str
    return isValid(d) ? d : null
  }
  const toYmd = (d) => (d ? format(d, 'yyyy-MM-dd') : '')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState('member')
  const [status, setStatus] = useState('active')
  const [stageName, setStageName] = useState('')
  const [level, setLevel] = useState('')
  const [paymentPercentage, setPaymentPercentage] = useState(100)
  const [membershipSince, setMembershipSince] = useState('')
  const [leaveUntil, setLeaveUntil] = useState('')
  const [instruments, setInstruments] = useState([])
  const [selectedInstruments, setSelectedInstruments] = useState([])
  const [instrumentSearch, setInstrumentSearch] = useState('')
  const [instrumentDropdownOpen, setInstrumentDropdownOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const instrumentDropdownRef = useRef(null)
  const instrumentInputRef = useRef(null)

  useEffect(() => {
    if (token) {
      fetchInstruments(token).then(setInstruments).catch(() => setInstruments([]))
    }
  }, [token])

  useEffect(() => {
    if (member) {
      setFirstName(member.first_name ?? member.name?.split(' ')[0] ?? '')
      setLastName(member.last_name ?? member.name?.split(' ').slice(1).join(' ') ?? '')
      setEmail(member.email || '')
      setPhone(member.phone || '')
      setRole(member.role === 'owner' ? 'owner' : ['admin'].includes(member.role) ? 'admin' : 'member')
      setStatus(member.status || 'active')
      setStageName(member.stage_name || '')
      setLevel(member.level || '')
      setPaymentPercentage(member.payment_percentage ?? 100)
      setMembershipSince(member.membership_since || '')
      setLeaveUntil(member.leave_until || '')
      setSelectedInstruments((member.instruments || []).map((i) => ({ id: i.id, name: i.name, family: i.family, is_primary: i.is_primary })))
    } else {
      setFirstName('')
      setLastName('')
      setEmail('')
      setPhone('')
      setRole('member')
      setStatus('active')
      setStageName('')
      setLevel('')
      setPaymentPercentage(100)
      setMembershipSince('')
      setLeaveUntil('')
      setSelectedInstruments([])
    }
  }, [member])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (instrumentDropdownOpen) {
          setInstrumentDropdownOpen(false)
          instrumentInputRef.current?.blur()
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, instrumentDropdownOpen])

  const filteredInstruments = useMemo(() => {
    const selectedIds = new Set(selectedInstruments.map((s) => s.id))
    const query = instrumentSearch.trim().toLowerCase()
    return instruments
      .filter((i) => !selectedIds.has(i.id) && (!query || i.name.toLowerCase().includes(query)))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }, [instruments, selectedInstruments, instrumentSearch])

  useEffect(() => {
    setHighlightedIndex(0)
  }, [instrumentSearch, filteredInstruments.length])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (instrumentDropdownRef.current && !instrumentDropdownRef.current.contains(e.target)) {
        setInstrumentDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleAddInstrument = (inst) => {
    if (!inst || selectedInstruments.some((s) => s.id === inst.id)) return
    setSelectedInstruments((prev) => [...prev, { id: inst.id, name: inst.name, family: inst.family, is_primary: prev.length === 0 }])
    setInstrumentSearch('')
    setInstrumentDropdownOpen(false)
  }

  const handleInstrumentInputKeyDown = (e) => {
    if (!instrumentDropdownOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') setInstrumentDropdownOpen(true)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightedIndex((i) => Math.min(i + 1, filteredInstruments.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const inst = filteredInstruments[highlightedIndex]
      if (inst) handleAddInstrument(inst)
    }
  }

  const handleRemoveInstrument = (id) => {
    setSelectedInstruments((prev) => {
      const next = prev.filter((s) => s.id !== id)
      const wasPrimary = prev.find((s) => s.id === id)?.is_primary
      if (wasPrimary && next.length > 0 && !next.some((s) => s.is_primary)) {
        return next.map((s, i) => ({ ...s, is_primary: i === 0 }))
      }
      return next
    })
  }

  const handleSetPrimary = (id) => {
    setSelectedInstruments((prev) =>
      prev.map((s) => ({ ...s, is_primary: s.id === id }))
    )
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const data = {
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim(),
      phone: phone.trim() || null,
      role,
      status,
      stage_name: stageName.trim() || null,
      level: level || null,
      payment_percentage: paymentPercentage,
      membership_since: membershipSince || null,
      leave_until: status === 'on_leave' && leaveUntil ? leaveUntil : null,
      instruments: selectedInstruments.map((s) => ({ id: s.id, is_primary: s.is_primary })),
    }
    if (isCreate && onCreate) {
      onCreate({
        name: `${firstName.trim()} ${lastName.trim()}`.trim(),
        email: data.email,
        phone: data.phone,
        role: data.role,
        status: data.status,
        stage_name: data.stage_name,
        level: data.level,
        payment_percentage: data.payment_percentage,
        membership_since: data.membership_since,
        leave_until: data.leave_until,
        instruments: data.instruments,
      })
    } else {
      onSave(data)
    }
  }

  const modalContent = (
    <div className={`member-edit-modal ${embedded ? 'member-edit-modal--embedded' : ''}`} onClick={(e) => !embedded && e.stopPropagation()}>
      <div className="member-edit-modal-header">
        <div className="member-edit-modal-header-title">
          <div className="member-edit-modal-header-icon">
            <HiUser aria-hidden />
          </div>
          <h2 id="member-edit-title">
            {isCreate ? t('membersPage.createMember', 'Crear miembro') : t('membersPage.editMember')}
          </h2>
        </div>
        {!embedded && (
          <button type="button" className="member-edit-modal-close" onClick={onClose} aria-label={t('common.close')}>
            <HiX />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="member-edit-modal-form">
          <div className="member-edit-modal-form-body">
            {error && <div className="member-edit-modal-error">{error}</div>}

            <section className="member-edit-modal-section">
              <h3 className="member-edit-modal-section-title">
                <HiUser className="member-edit-modal-section-icon" aria-hidden />
                {t('membersPage.sectionPersonal')}
              </h3>
              <div className="member-edit-modal-section-content">
                <div className="member-edit-modal-row">
                  <div className="member-edit-modal-field">
                    <label htmlFor="member-first-name">{t('membersPage.firstName')}</label>
                    <input
                      id="member-first-name"
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="member-edit-modal-field">
                    <label htmlFor="member-last-name">{t('membersPage.lastName')}</label>
                    <input
                      id="member-last-name"
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </div>
                </div>
                <div className="member-edit-modal-field">
                  <label htmlFor="member-email">{t('auth.email')}</label>
                  <div className="member-edit-modal-input-wrap">
                    <HiMail className="member-edit-modal-field-icon" aria-hidden />
                    <input
                      id="member-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="member-edit-modal-field">
                  <label htmlFor="member-phone">{t('auth.phone')}</label>
                  <div className="member-edit-modal-input-wrap">
                    <HiPhone className="member-edit-modal-field-icon" aria-hidden />
                    <input
                      id="member-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="member-edit-modal-section">
              <h3 className="member-edit-modal-section-title">
                <HiCollection className="member-edit-modal-section-icon" aria-hidden />
                {t('membersPage.sectionProfile')}
              </h3>
              <div className="member-edit-modal-section-content">
                <div className="member-edit-modal-field">
                  <label htmlFor="member-stage">{t('membersPage.stageName')}</label>
                  <div className="member-edit-modal-input-wrap">
                    <HiBadgeCheck className="member-edit-modal-field-icon" aria-hidden />
                    <input
                      id="member-stage"
                      type="text"
                      value={stageName}
                      onChange={(e) => setStageName(e.target.value)}
                      placeholder={t('membersPage.stageNamePlaceholder')}
                    />
                  </div>
                </div>
                <div className="member-edit-modal-row">
                  <div className="member-edit-modal-field">
                    <label htmlFor="member-level">{t('membersPage.level')}</label>
                    <div className="member-edit-modal-input-wrap">
                      <HiBadgeCheck className="member-edit-modal-field-icon" aria-hidden />
                      <select id="member-level" value={level} onChange={(e) => setLevel(e.target.value)}>
                        <option value="">{t('membersPage.levelPlaceholder')}</option>
                        <option value="amateur">{t('membersPage.levelAmateur')}</option>
                        <option value="amateur_plus">{t('membersPage.levelAmateurPlus')}</option>
                        <option value="profesional">{t('membersPage.levelProfesional')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="member-edit-modal-field">
                    <label htmlFor="member-payment-percentage">{t('membersPage.paymentPercentage')}</label>
                    <div className="member-edit-modal-payment-wrap">
                      <div className="member-edit-modal-input-wrap member-edit-modal-input-wrap--payment">
                        <span className="member-edit-modal-field-icon member-edit-modal-currency-icon" aria-hidden>€</span>
                        <input
                          id="member-payment-percentage"
                          type="number"
                          min={0}
                          max={100}
                          value={paymentPercentage}
                          onChange={(e) => {
                            const v = e.target.value === '' ? 100 : Math.max(0, Math.min(100, Number(e.target.value)))
                            setPaymentPercentage(v)
                          }}
                          placeholder={t('membersPage.paymentPercentagePlaceholder', '0-100')}
                        />
                        <span className="member-edit-modal-payment-suffix">%</span>
                      </div>
                      <div className="member-edit-modal-payment-presets">
                        <button type="button" onClick={() => setPaymentPercentage(50)}>50%</button>
                        <button type="button" onClick={() => setPaymentPercentage(75)}>75%</button>
                        <button type="button" onClick={() => setPaymentPercentage(100)}>100%</button>
                      </div>
                    </div>
                  </div>
                  <div className="member-edit-modal-field">
                    <label htmlFor="member-membership-since">{t('membersPage.membershipSince')}</label>
                    <div className="member-edit-modal-input-wrap member-edit-modal-input-wrap--datepicker">
                      <HiCalendar className="member-edit-modal-field-icon" aria-hidden />
                      <DatePicker
                        id="member-membership-since"
                        selected={toDate(membershipSince)}
                        onChange={(d) => setMembershipSince(toYmd(d))}
                        locale={dateLocale}
                        dateFormat="dd/MM/yyyy"
                        placeholderText={t('membersPage.membershipSincePlaceholder', 'Seleccionar fecha')}
                        className="member-edit-modal-date-input"
                        popperClassName="member-edit-datepicker-popper"
                        showMonthDropdown
                        showYearDropdown
                        dropdownMode="select"
                        maxDate={new Date()}
                      />
                    </div>
                  </div>
                </div>
                <div className="member-edit-modal-field member-edit-modal-field--instruments">
                  <label>{t('membersPage.instruments')}</label>
            <div className="member-edit-modal-instruments" ref={instrumentDropdownRef}>
              <div className="member-edit-modal-instruments-add member-edit-modal-instruments-add--search">
                <div className="member-edit-modal-instrument-search-wrap">
                  <HiCollection className="member-edit-modal-instrument-search-icon" aria-hidden />
                  <input
                    ref={instrumentInputRef}
                    type="text"
                    value={instrumentSearch}
                    onChange={(e) => {
                      setInstrumentSearch(e.target.value)
                      setInstrumentDropdownOpen(true)
                    }}
                    onFocus={() => setInstrumentDropdownOpen(true)}
                    onKeyDown={handleInstrumentInputKeyDown}
                    className="member-edit-modal-instrument-search"
                    placeholder={t('membersPage.instrumentsPlaceholder')}
                    autoComplete="off"
                  />
                  {(instrumentSearch || instrumentDropdownOpen) && filteredInstruments.length > 0 && (
                    <ul
                      className="member-edit-modal-instrument-dropdown"
                      role="listbox"
                      aria-label={t('membersPage.instruments')}
                    >
                      {filteredInstruments.map((inst, idx) => (
                        <li
                          key={inst.id}
                          role="option"
                          aria-selected={idx === highlightedIndex}
                          className={`member-edit-modal-instrument-option ${idx === highlightedIndex ? 'is-highlighted' : ''}`}
                          onMouseDown={(e) => {
                            e.preventDefault()
                            handleAddInstrument(inst)
                          }}
                        >
                          {inst.name}
                          {inst.family && <span className="member-edit-modal-instrument-family">{inst.family}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <div className="member-edit-modal-instruments-list">
                {selectedInstruments.map((s) => (
                  <span key={s.id} className="member-edit-modal-instrument-chip">
                    <InstrumentIcon family={s.family} className="member-edit-modal-instrument-chip-icon" />
                    <button
                      type="button"
                      className={`member-edit-modal-chip-primary ${s.is_primary ? 'is-primary' : ''}`}
                      onClick={() => handleSetPrimary(s.id)}
                      title={t('membersPage.instrumentsPrimary')}
                      aria-label={t('membersPage.instrumentsPrimary')}
                    >
                      <HiStar />
                    </button>
                    <span>{s.name}</span>
                    <button
                      type="button"
                      className="member-edit-modal-chip-remove"
                      onClick={() => handleRemoveInstrument(s.id)}
                      aria-label={t('common.remove')}
                    >
                      <HiX />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
              </div>
            </section>

            <section className="member-edit-modal-section">
              <h3 className="member-edit-modal-section-title">
                <HiShieldCheck className="member-edit-modal-section-icon" aria-hidden />
                {t('membersPage.sectionRole')}
              </h3>
              <div className="member-edit-modal-section-content">
                <div className="member-edit-modal-row">
                  <div className="member-edit-modal-field">
                    <label htmlFor="member-role">{t('membersPage.role')}</label>
                    <div className="member-edit-modal-input-wrap">
                      <HiShieldCheck className="member-edit-modal-field-icon" aria-hidden />
                      <select id="member-role" value={role} onChange={(e) => setRole(e.target.value)}>
                        <option value="member">{t('membersPage.roleMember')}</option>
                        <option value="admin">{t('membersPage.roleAdmin')}</option>
                        {!isCreate && <option value="owner">{t('membersPage.roleOwner')}</option>}
                      </select>
                    </div>
                  </div>
                  <div className="member-edit-modal-field">
                    <label htmlFor="member-status">{t('membersPage.status')}</label>
                    <div className="member-edit-modal-input-wrap">
                      <HiStatusOnline className="member-edit-modal-field-icon" aria-hidden />
                      <select id="member-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                        <option value="active">{t('membersPage.statusActive')}</option>
                        <option value="inactive">{t('membersPage.statusInactive')}</option>
                        <option value="on_leave">{t('membersPage.statusOnLeave')}</option>
                      </select>
                    </div>
                  </div>
                </div>

                {status === 'on_leave' && (
                  <div className="member-edit-modal-field">
                    <label htmlFor="member-leave">{t('membersPage.leaveUntilLabel')}</label>
                    <div className="member-edit-modal-input-wrap member-edit-modal-input-wrap--datepicker">
                      <HiCalendar className="member-edit-modal-field-icon" aria-hidden />
                      <DatePicker
                        id="member-leave"
                        selected={toDate(leaveUntil)}
                        onChange={(d) => setLeaveUntil(toYmd(d))}
                        locale={dateLocale}
                        dateFormat="dd/MM/yyyy"
                        placeholderText={t('membersPage.leaveUntilPlaceholder', 'Seleccionar fecha')}
                        className="member-edit-modal-date-input"
                        popperClassName="member-edit-datepicker-popper"
                        showMonthDropdown
                        showYearDropdown
                        dropdownMode="select"
                        minDate={new Date()}
                      />
                    </div>
                  </div>
                )}

                {member?.joined_at && (
                  <div className="member-edit-modal-field member-edit-modal-field--readonly">
                    <label>{t('membersPage.platformJoinedAt')}</label>
                    <div className="member-edit-modal-input-wrap member-edit-modal-input-wrap--readonly">
                      <HiCalendar className="member-edit-modal-field-icon" aria-hidden />
                      <span className="member-edit-modal-readonly">
                        {new Date(member.joined_at).toLocaleDateString(undefined, {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>

          <div className="member-edit-modal-actions">
            <button type="button" className="member-edit-modal-btn member-edit-modal-btn--secondary" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="member-edit-modal-btn member-edit-modal-btn--primary" disabled={loading}>
              {loading ? t('common.loading') : (isCreate ? t('common.saving') : t('common.save'))}
            </button>
          </div>
        </form>
    </div>
  )

  if (embedded) {
    return modalContent
  }
  return (
    <div className="member-edit-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="member-edit-title">
      {modalContent}
    </div>
  )
}
