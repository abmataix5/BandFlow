import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconEdit, IconPlus, IconTrash } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useDebounce } from '../../../hooks/useDebounce'
import { useFlashMessage } from '../../../hooks/useFlashMessage'
import { useQuery } from '../../../hooks/useQuery'
import { useUrlState } from '../../../hooks/useUrlState'
import { deleteWork, fetchWorks, formatDuration } from '../../../services/repertoire/repertoireService'
import RepertorioTabs from './RepertorioTabs'
import WorkModal from './WorkModal'
import '../Finanzas/Finanzas.scss'
import './Repertorio.scss'

/** Repertorio · Biblioteca de obras y particellas. */
export default function ObrasPage() {
  const { t } = useTranslation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const [url, updateUrl] = useUrlState({ q: '', genero: '' })
  const q = useDebounce(url.q, 250)
  const [modal, setModal] = useState(null) // null | 'new' | work
  const [successMsg, flash] = useFlashMessage()
  const [error, setError] = useState('')

  const query = useQuery(
    slug && token ? JSON.stringify(['works', slug, q, url.genero]) : null,
    (signal) => fetchWorks(token, slug, { q, genero: url.genero }, { signal }),
    null,
  )
  const works = query.data?.works
  const generos = query.data?.generos ?? []

  const remove = async (work) => {
    if (!window.confirm(t('repertoire.deleteWorkConfirm', { name: work.titulo }))) return
    setError('')
    try {
      await deleteWork(token, slug, work.id)
      flash(t('repertoire.workDeleted'))
      query.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="fin-page rep-page">
      <RepertorioTabs />

      <div className="fin-toolbar">
        <div className="fin-filters">
          <input className="rep-search" type="search" value={url.q} onChange={(e) => updateUrl({ q: e.target.value })}
            placeholder={t('repertoire.searchWorks')} aria-label={t('repertoire.searchWorks')} />
          <label className="fin-select">
            <span className="fb-sr-only">{t('repertoire.genre')}</span>
            <select value={url.genero} onChange={(e) => updateUrl({ genero: e.target.value })}>
              <option value="">{t('repertoire.allGenres')}</option>
              {generos.map((g) => <option key={g} value={g}>{t(`repertoire.genres.${g}`)}</option>)}
            </select>
          </label>
        </div>
        <div className="fin-head-actions">
          <button type="button" className="fb-btn fb-btn--primary" onClick={() => setModal('new')}><IconPlus aria-hidden />{t('repertoire.newWork')}</button>
        </div>
      </div>

      {(query.error || error) && <div className="fin-alert fin-alert--error">{query.error || error}</div>}
      {successMsg && <div className="fin-alert fin-alert--success" role="status">{successMsg}</div>}

      {!works ? (
        <div className="fin-skeleton" aria-busy="true">{[1, 2, 3].map((i) => <div key={i} />)}</div>
      ) : works.length === 0 ? (
        <section className="fin-card">
          <div className="fin-empty-state fin-empty-state--inline">
            <h2>{q || url.genero ? t('repertoire.noResults') : t('repertoire.emptyWorksTitle')}</h2>
            <p>{t('repertoire.emptyWorksDesc')}</p>
            {!q && !url.genero && <button type="button" className="fb-btn fb-btn--primary" onClick={() => setModal('new')}><IconPlus aria-hidden />{t('repertoire.newWork')}</button>}
          </div>
        </section>
      ) : (
        <section className="fin-card">
          <div className="fin-table-wrap">
            <table className="fin-table rep-table">
              <thead>
                <tr>
                  <th>{t('repertoire.workTitle')}</th>
                  <th>{t('repertoire.genre')}</th>
                  <th className="num">{t('repertoire.duration')}</th>
                  <th className="num">{t('repertoire.parts')}</th>
                  <th aria-label={t('finances.actions')} />
                </tr>
              </thead>
              <tbody>
                {works.map((w) => (
                  <tr key={w.id} className="rep-row" onClick={() => setModal(w)}>
                    <td>
                      <strong>{w.titulo}</strong>
                      <span className="fin-sub">{[w.compositor, w.arreglista && t('repertoire.arrangedBy', { name: w.arreglista })].filter(Boolean).join(' · ') || '—'}</span>
                    </td>
                    <td>{w.genero ? <span className="rep-genre">{t(`repertoire.genres.${w.genero}`)}</span> : '—'}</td>
                    <td className="num">{formatDuration(w.duracion_segundos)}</td>
                    <td className="num">
                      <span className={`rep-count ${w.num_particellas === 0 ? 'is-empty' : ''}`}>{w.num_particellas}</span>
                    </td>
                    <td className="num fin-row-actions" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="fin-icon-btn" onClick={() => setModal(w)} aria-label={t('repertoire.editWork')} title={t('repertoire.editWork')}><IconEdit /></button>
                      <button type="button" className="fin-icon-btn fin-danger" onClick={() => remove(w)} aria-label={t('repertoire.deleteWork')} title={t('repertoire.deleteWork')}><IconTrash /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {modal && (
        <WorkModal
          key={modal === 'new' ? 'new' : modal.id}
          token={token}
          slug={slug}
          work={modal === 'new' ? null : modal}
          generos={generos}
          onClose={() => setModal(null)}
          onChanged={query.reload}
        />
      )}
    </div>
  )
}
