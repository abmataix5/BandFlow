import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconCalendar, IconDocument, IconEdit, IconPlus, IconTrash } from '../../../components/icons'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useFlashMessage } from '../../../hooks/useFlashMessage'
import { useQuery } from '../../../hooks/useQuery'
import { deleteRepertoire, downloadSgae, fetchRepertoires, fetchWorks, formatDuration } from '../../../services/repertoire/repertoireService'
import { getIntlLocale } from '../../../utils/date'
import RepertorioTabs from './RepertorioTabs'
import RepertoireModal from './RepertoireModal'
import '../Finanzas/Finanzas.scss'
import './Repertorio.scss'

/** Repertorio · Programas de concierto (obras ordenadas, vinculables a actos). */
export default function ProgramasPage() {
  const { t, i18n } = useTranslation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const slug = currentAssociation?.slug
  const [modal, setModal] = useState(null)
  const [successMsg, flash] = useFlashMessage()
  const [error, setError] = useState('')

  const query = useQuery(
    slug && token ? JSON.stringify(['repertoires', slug]) : null,
    async (signal) => {
      const [repertoires, { works }] = await Promise.all([fetchRepertoires(token, slug, { signal }), fetchWorks(token, slug, {}, { signal })])
      return { repertoires, works }
    },
    null,
  )
  const data = query.data

  const remove = async (r) => {
    if (!window.confirm(t('repertoire.deleteProgramConfirm', { name: r.nombre }))) return
    try {
      await deleteRepertoire(token, slug, r.id)
      flash(t('repertoire.programDeleted'))
      query.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  const fmtDate = (iso) => new Date(iso).toLocaleDateString(getIntlLocale(i18n.language), { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div className="fin-page rep-page">
      <RepertorioTabs />

      <div className="fin-toolbar">
        <p className="rep-intro">{t('repertoire.programsIntro')}</p>
        <div className="fin-head-actions">
          <button type="button" className="fb-btn fb-btn--primary" onClick={() => setModal('new')}><IconPlus aria-hidden />{t('repertoire.newProgram')}</button>
        </div>
      </div>

      {(query.error || error) && <div className="fin-alert fin-alert--error">{query.error || error}</div>}
      {successMsg && <div className="fin-alert fin-alert--success" role="status">{successMsg}</div>}

      {!data ? (
        <div className="fin-skeleton" aria-busy="true">{[1, 2].map((i) => <div key={i} />)}</div>
      ) : data.repertoires.length === 0 ? (
        <section className="fin-card">
          <div className="fin-empty-state fin-empty-state--inline">
            <h2>{t('repertoire.emptyProgramsTitle')}</h2>
            <p>{t('repertoire.emptyProgramsDesc')}</p>
            <button type="button" className="fb-btn fb-btn--primary" onClick={() => setModal('new')}><IconPlus aria-hidden />{t('repertoire.newProgram')}</button>
          </div>
        </section>
      ) : (
        <div className="rep-programs">
          {data.repertoires.map((r) => (
            <article key={r.id} className="rep-program">
              <header>
                <h2>{r.nombre}</h2>
                <p>{t('repertoire.worksCount', { count: r.num_obras })} · {formatDuration(r.duracion_total, { long: true })}</p>
              </header>
              {r.descripcion && <p className="rep-program__desc">{r.descripcion}</p>}
              {r.obras.length > 0 && (
                <ol className="rep-program__works">
                  {r.obras.slice(0, 7).map((o) => <li key={o.id}>{o.titulo}</li>)}
                  {r.obras.length > 7 && <li className="rep-muted">{t('repertoire.andMore', { count: r.obras.length - 7 })}</li>}
                </ol>
              )}
              {r.eventos.length > 0 && (
                <p className="rep-program__events">
                  <IconCalendar aria-hidden /> {r.eventos.map((e) => `${e.nombre} (${fmtDate(e.fecha_hora)})`).join(' · ')}
                </p>
              )}
              <footer>
                <button type="button" className="fb-btn fb-btn--secondary fb-btn--sm" onClick={() => setModal(r)}><IconEdit aria-hidden /> {t('common.edit')}</button>
                <button type="button" className="fb-btn fb-btn--ghost fb-btn--sm" onClick={() => downloadSgae(token, slug, r).catch((err) => setError(err.message))} disabled={r.num_obras === 0} title={t('repertoire.sgaeHint')}>
                  <IconDocument aria-hidden /> {t('repertoire.sgae')}
                </button>
                <button type="button" className="fin-icon-btn fin-danger" onClick={() => remove(r)} aria-label={t('repertoire.deleteProgram')} title={t('repertoire.deleteProgram')}><IconTrash /></button>
              </footer>
            </article>
          ))}
        </div>
      )}

      {modal && data && (
        <RepertoireModal
          key={modal === 'new' ? 'new' : modal.id}
          token={token}
          slug={slug}
          repertoire={modal === 'new' ? null : modal}
          works={data.works}
          onClose={() => setModal(null)}
          onSaved={(kind) => { flash(kind === 'created' ? t('repertoire.programCreated') : t('repertoire.programUpdated')); query.reload() }}
        />
      )}
    </div>
  )
}
