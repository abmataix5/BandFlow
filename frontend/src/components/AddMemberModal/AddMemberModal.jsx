import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  IconCheck,
  IconClose,
  IconCopy,
  IconLink,
  IconUserAdd,
} from '../icons'
import { createMember } from '../../services/associations/associationService'
import MemberEditModal from '../MemberEditModal/MemberEditModal'
import { useDialogFocus } from '../../hooks/useDialogFocus'
import './AddMemberModal.scss'

const TAB = { link: 'link', manual: 'manual' }

export default function AddMemberModal({ association, onClose, token, onSuccess }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState(TAB.manual)
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const dialogRef = useRef(null)
  useDialogFocus(dialogRef, Boolean(association))

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const code = association?.slug || association?.invite_code || ''
  const inviteUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/join?slug=${encodeURIComponent(association?.slug || '')}`
    : ''

  const handleCreateMember = async (data) => {
    if (!token || !association?.slug) return
    setError('')
    setLoading(true)
    try {
      await createMember(token, association.slug, data)
      onSuccess?.()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = async () => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      const input = document.createElement('input')
      input.value = code
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleCopyLink = async () => {
    if (!inviteUrl) return
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      const input = document.createElement('input')
      input.value = inviteUrl
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  if (!association) return null

  return (
    <div
      ref={dialogRef}
      className="add-member-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('membersPage.addMember')}
    >
      <div className="add-member-modal" onClick={(e) => e.stopPropagation()}>
        <div className="add-member-modal-header">
          <h2 className="add-member-modal-title">{t('membersPage.addMember')}</h2>
          <button
            type="button"
            className="add-member-modal-close"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <IconClose />
          </button>
        </div>
        <div className="add-member-modal-body">
          <div className="add-member-modal-tabs">
            <button
              type="button"
              className={`add-member-modal-tab ${tab === TAB.manual ? 'is-active' : ''}`}
              onClick={() => setTab(TAB.manual)}
            >
              <IconUserAdd aria-hidden />
              {t('membersPage.addManually', 'Crear manualmente')}
            </button>
            <button
              type="button"
              className={`add-member-modal-tab ${tab === TAB.link ? 'is-active' : ''}`}
              onClick={() => setTab(TAB.link)}
            >
              <IconLink aria-hidden />
              {t('membersPage.addByLink', 'Por enlace')}
            </button>
          </div>

          {tab === TAB.link && (
            <>
              <p className="add-member-modal-desc">{t('membersPage.addMemberDesc')}</p>
              <div className="add-member-modal-code-block">
                <code className="add-member-modal-code">{code}</code>
                <button
                  type="button"
                  className="add-member-modal-copy-btn"
                  onClick={handleCopy}
                  aria-label={t('common.copy')}
                >
                  {copied ? <IconCheck /> : <IconCopy />}
                  <span>{copied ? t('common.copied') : t('common.copy')}</span>
                </button>
              </div>
              <div className="add-member-modal-link-block">
                <label className="add-member-modal-link-label">{t('membersPage.inviteLink')}</label>
                <div className="add-member-modal-link-row">
                  <input
                    type="text"
                    readOnly
                    value={inviteUrl}
                    className="add-member-modal-link-input"
                    aria-label={t('membersPage.inviteLink')}
                  />
                  <button
                    type="button"
                    className="add-member-modal-copy-btn add-member-modal-copy-btn--link"
                    onClick={handleCopyLink}
                    aria-label={t('common.copy')}
                  >
                    {copied ? <IconCheck /> : <IconCopy />}
                  </button>
                </div>
              </div>
              <p className="add-member-modal-hint">{t('membersPage.addMemberHint')}</p>
            </>
          )}

          {tab === TAB.manual && (
            <div className="add-member-modal-embedded-form">
              <MemberEditModal
                member={null}
                token={token}
                onCreate={handleCreateMember}
                onClose={() => { setTab(TAB.manual); setError('') }}
                loading={loading}
                error={error}
                embedded
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
