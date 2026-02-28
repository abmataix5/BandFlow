import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import {
  fetchMembers,
  updateMember,
  deleteMember,
} from '../../../services/associations/associationService'
import {
  HiMail,
  HiPhone,
  HiUserGroup,
  HiBan,
  HiPause,
  HiPencil,
  HiTrash,
  HiCollection,
  HiUserAdd,
} from 'react-icons/hi'
import MemberEditModal from '../../../components/MemberEditModal/MemberEditModal'
import AddMemberModal from '../../../components/AddMemberModal/AddMemberModal'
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

  const isAdmin = ['admin', 'owner'].includes(currentAssociation?.role)

  const loadMembers = () => {
    if (!currentAssociation || !token) return
    setLoading(true)
    setError('')
    fetchMembers(token, currentAssociation.slug)
      .then(setData)
      .catch((err) => {
        setError(err.message)
        setData({ summary: { active: 0, inactive: 0, on_leave: 0 }, members: [] })
      })
      .finally(() => setLoading(false))
  }

  useEffect(loadMembers, [currentAssociation?.id, currentAssociation?.slug, token])

  const { summary, members } = data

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
          <div className="miembros-summary">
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

          {isAdmin && (
            <div className="miembros-toolbar">
              <button
                type="button"
                className="miembros-add-btn"
                onClick={() => setShowAddMemberModal(true)}
              >
                <HiUserAdd aria-hidden />
                <span>{t('membersPage.addMember')}</span>
              </button>
            </div>
          )}

          {members.length === 0 ? (
            <div className="miembros-empty">
              <div className="miembros-empty-icon">
                <HiUserAdd aria-hidden />
              </div>
              <p className="miembros-empty-title">{t('membersPage.emptyTitle')}</p>
              <p className="miembros-empty-desc">{t('membersPage.empty')}</p>
            </div>
          ) : (
            <div className="miembros-list">
              {members.map((member) => (
                <article key={member.id} className="miembros-card">
                  <div className="miembros-card-avatar" aria-hidden>
                    {getInitials(member.name)}
                  </div>
                  <div className="miembros-card-body">
                    <div className="miembros-card-header">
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
                    <div className="miembros-card-details">
                      <div className="miembros-card-detail">
                        <HiMail className="miembros-card-detail-icon" aria-hidden />
                        <span>{member.email}</span>
                      </div>
                      {member.phone && (
                        <div className="miembros-card-detail">
                          <HiPhone className="miembros-card-detail-icon" aria-hidden />
                          <span>{member.phone}</span>
                        </div>
                      )}
                      {member.instruments?.length > 0 && (
                        <div className="miembros-card-detail miembros-card-detail--instruments">
                          <HiCollection className="miembros-card-detail-icon" aria-hidden />
                          <span className="miembros-instruments">
                            {member.instruments.map((i) => (
                              <span key={i.id} className={`miembros-instrument-tag ${i.is_primary ? 'is-primary' : ''}`}>
                                {i.name}
                                {i.is_primary && ' ★'}
                              </span>
                            ))}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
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
                </article>
              ))}
            </div>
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
