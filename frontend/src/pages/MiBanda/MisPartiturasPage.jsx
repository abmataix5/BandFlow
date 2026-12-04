import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconChevronDown, IconDocument, IconDownload, IconMusicBook } from '../../components/icons'
import { useAssociation } from '../../contexts/AssociationContext'
import { useAuth } from '../../contexts/AuthContext'
import { useQuery } from '../../hooks/useQuery'
import { useUrlState } from '../../hooks/useUrlState'
import {
  downloadPart, fetchRepertoire, fetchRepertoires, fetchWorks, formatDuration, viewPart,
} from '../../services/repertoire/repertoireService'
import { getIntlLocale } from '../../utils/date'
import './MisPartiturasPage.scss'

/** Lista de obras con las particellas que puede ver el músico. */
function WorkList({ works, token, slug, onError, numbered = false }) {
  const { t } = useTranslation()

  return (
    <ol className={`mp-works ${numbered ? 'is-numbered' : ''}`}>
      {works.map((w, index) => (
        <li key={w.id} className="mp-work">
          <div className="mp-work__head">
            {numbered && <span className="mp-work__n">{index + 1}</span>}
            <span className="mp-work__title">
              <strong>{w.titulo}</strong>
              <small>{[w.compositor, formatDuration(w.duracion_segundos)].filter((x) => x && x !== '—').join(' · ')}</small>
            </span>
            {w.audio_url && <a className="mp-listen" href={w.audio_url} target="_blank" rel="noreferrer">{t('repertoire.listen')}</a>}
          </div>
          {w.particellas.length === 0 ? (
            <p className="mp-none">{t('repertoire.noPartForYou')}</p>
          ) : (
            <ul className="mp-parts">
              {w.particellas.map((p) => (
                <li key={p.id}>
                  <button type="button" className="mp-part" onClick={() => viewPart(token, slug, p.id).catch((e) => onError(e.message))}>
                    <IconDocument aria-hidden />
                    <span>{p.nombre}</span>
                  </button>
                  <button type="button" className="mp-download" onClick={() => downloadPart(token, slug, p, w.titulo).catch((e) => onError(e.message))}
                    aria-label={t('repertoire.downloadPart', { name: p.nombre })} title={t('repertoire.download')}>
                    <IconDownload />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  )
}

/** Un repertorio desplegable con sus obras (se cargan al abrirlo). */
function ProgramCard({ program, token, slug, open, onToggle, onError }) {
  const { t, i18n } = useTranslation()
  const detail = useQuery(open ? JSON.stringify(['my-program', slug, program.id]) : null, (signal) => fetchRepertoire(token, slug, program.id, { signal }), null)
  const next = program.eventos.find((e) => new Date(e.fecha_hora) >= new Date()) ?? program.eventos.at(-1)

  return (
    <section className={`mb-card mp-program ${open ? 'is-open' : ''}`}>
      <button type="button" className="mp-program__toggle" onClick={onToggle} aria-expanded={open}>
        <span className="mp-program__icon" aria-hidden><IconMusicBook /></span>
        <span className="mp-program__info">
          <strong>{program.nombre}</strong>
          <small>
            {t('repertoire.worksCount', { count: program.num_obras })}
            {next && ` · ${next.nombre}, ${new Date(next.fecha_hora).toLocaleDateString(getIntlLocale(i18n.language), { day: 'numeric', month: 'short' })}`}
          </small>
        </span>
        <IconChevronDown className="mp-program__chevron" aria-hidden />
      </button>
      {open && (
        <div className="mp-program__body">
          {!detail.data ? <div className="mb-skeleton"><div /></div> : <WorkList works={detail.data.obras} token={token} slug={slug} onError={onError} numbered />}
        </div>
      )}
    </section>
  )
}

/** Área del músico · Mis partituras: solo las particellas de mis instrumentos. */
export default function MisPartiturasPage() {
  const { t } = useTranslation()
  const { token } = useAuth()
  const { currentAssociation } = useAssociation()
  const slug = currentAssociation?.slug
  const [url, updateUrl] = useUrlState({ vista: 'programas', repertorio: '', q: '' })
  const [error, setError] = useState('')

  const programs = useQuery(
    slug && token && url.vista === 'programas' ? JSON.stringify(['my-programs', slug]) : null,
    (signal) => fetchRepertoires(token, slug, { signal }),
    null,
  )
  const library = useQuery(
    slug && token && url.vista === 'obras' ? JSON.stringify(['my-works', slug]) : null,
    (signal) => fetchWorks(token, slug, {}, { signal }),
    null,
  )

  const term = url.q.trim().toLowerCase()
  const works = (library.data?.works ?? []).filter((w) => !term || `${w.titulo} ${w.compositor ?? ''}`.toLowerCase().includes(term))

  return (
    <div className="mb-page">
      <div className="mb-page-head">
        <h2 className="mb-sr-only">{t('myBand.nav.scores')}</h2>
        <div className="mb-segmented" role="tablist">
          {['programas', 'obras'].map((v) => (
            <button key={v} type="button" role="tab" aria-selected={url.vista === v} className={url.vista === v ? 'is-active' : ''} onClick={() => updateUrl({ vista: v })}>
              {v === 'programas' ? t('repertoire.tabPrograms') : t('repertoire.allWorks')}
            </button>
          ))}
        </div>
      </div>

      <p className="mp-hint">{t('repertoire.onlyYourParts')}</p>
      {(error || programs.error || library.error) && <div className="mb-error-box">{error || programs.error || library.error}</div>}

      {url.vista === 'programas' ? (
        !programs.data ? <div className="mb-skeleton"><div /><div /></div> : programs.data.length === 0 ? (
          <section className="mb-card mb-empty">
            <span className="mb-card-icon" aria-hidden><IconMusicBook /></span>
            <p>{t('repertoire.noProgramsForMusician')}</p>
          </section>
        ) : (
          <div className="mp-programs">
            {programs.data.map((p) => (
              <ProgramCard key={p.id} program={p} token={token} slug={slug} onError={setError}
                open={String(url.repertorio) === String(p.id)}
                onToggle={() => updateUrl({ repertorio: String(url.repertorio) === String(p.id) ? '' : String(p.id) })} />
            ))}
          </div>
        )
      ) : (
        <>
          <input className="mp-search" type="search" value={url.q} onChange={(e) => updateUrl({ q: e.target.value })} placeholder={t('repertoire.searchWorks')} aria-label={t('repertoire.searchWorks')} />
          {!library.data ? <div className="mb-skeleton"><div /><div /></div> : works.length === 0 ? (
            <section className="mb-card mb-empty"><p>{t('repertoire.noResults')}</p></section>
          ) : (
            <section className="mb-card"><WorkList works={works} token={token} slug={slug} onError={setError} /></section>
          )}
        </>
      )}
    </div>
  )
}
