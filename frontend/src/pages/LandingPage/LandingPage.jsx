import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  IconArrowRight,
  IconBadgeCheck,
  IconBuilding,
  IconBus,
  IconCalendar,
  IconCash,
  IconCheck,
  IconClipboard,
  IconDownload,
  IconGlobe,
  IconIdCard,
  IconLink,
  IconPhoto,
  IconShield,
  IconStar,
  IconUser,
} from '../../components/icons'
import LanguageSelector from '../../components/LanguageSelector/LanguageSelector'
import Logo from '../../components/Logo'
import './LandingPage.scss'

const LOGIN_URL = '/auth?modo=login'
const CREATE_URL = '/auth?modo=crear'
const JOIN_URL = '/auth?modo=unirme'

const TICKER = ['members', 'rehearsals', 'concerts', 'parades', 'rollCall', 'instruments', 'uniforms', 'payments', 'requests']

const FEATURES = [
  { id: 'profiles', icon: IconIdCard },
  { id: 'invites', icon: IconLink },
  { id: 'requests', icon: IconClipboard },
  { id: 'calendar', icon: IconCalendar },
  { id: 'payments', icon: IconCash },
  { id: 'logistics', icon: IconBus },
  { id: 'files', icon: IconPhoto },
  { id: 'export', icon: IconDownload },
  { id: 'multi', icon: IconBuilding },
  { id: 'roles', icon: IconShield },
  { id: 'tenure', icon: IconStar },
  { id: 'languages', icon: IconGlobe },
]

const STEPS = ['create', 'invite', 'play']

// Datos de muestra de las maquetas: nombres ficticios, solo ilustrativos.
const ROLL_CALL = [
  { name: 'Marta S.', section: 'clarinet', present: true },
  { name: 'Pau G.', section: 'trumpet', present: true },
  { name: 'Lucía R.', section: 'percussion', present: false },
]

const LINEUP = [
  { section: 'clarinet', filled: 6, total: 6 },
  { section: 'sax', filled: 4, total: 5 },
  { section: 'trumpet', filled: 5, total: 5 },
  { section: 'percussion', filled: 3, total: 4 },
]

const INVENTORY = [
  { number: '042', item: 'bassDrum', holder: 'Pau G.' },
  { number: '021', item: 'clarinet', holder: 'Marta S.' },
  { number: '051', item: 'euphonium', holder: null },
]

function Eyebrow({ children }) {
  return (
    <p className="landing-eyebrow">
      <span className="landing-eyebrow-mark" aria-hidden />
      {children}
    </p>
  )
}

/** Maqueta del panel que acompaña al titular. Decorativa. */
function HeroMockup({ t }) {
  return (
    <div className="landing-mockup" aria-hidden>
      <div className="landing-mockup-plate" />
      <div className="landing-mockup-panel">
        <div className="landing-mockup-bar">
          <span>{t('landing.mockup.today')}</span>
          <Logo size={22} tone="light" />
        </div>

        <div className="landing-mockup-event">
          <span className="landing-mockup-label">{t('landing.mockup.nextEvent')}</span>
          <strong>{t('landing.mockup.eventName')}</strong>
          <div className="landing-mockup-chips">
            <span>{t('landing.mockup.eventDate')}</span>
            <span>{t('landing.mockup.eventMusicians')}</span>
          </div>
          <span className="landing-mockup-cta">{t('landing.mockup.rollCall')}</span>
        </div>

        <div className="landing-mockup-row">
          <div>
            <strong>32</strong>
            <span>/ 37</span>
          </div>
          <span className="landing-mockup-muted">{t('landing.mockup.confirmed')}</span>
          <div className="landing-mockup-dots">
            {[1, 1, 1, 1, 1, 1, 0].map((on, i) => (
              <i key={i} className={on ? 'is-on' : ''} />
            ))}
          </div>
        </div>

        <div className="landing-mockup-row landing-mockup-row--split">
          <span className="landing-mockup-muted">{t('landing.mockup.instruments')}</span>
          <strong>30</strong>
        </div>
      </div>
    </div>
  )
}

export default function LandingPage() {
  const { t } = useTranslation()
  const year = new Date().getFullYear()

  return (
    <div className="landing">
      <a href="#contenido" className="landing-skip">{t('landing.skip')}</a>

      <header className="landing-nav">
        <div className="landing-container landing-nav-inner">
          <Link to="/" className="landing-nav-logo" aria-label="FlowBand">
            <Logo size={36} tone="light" />
          </Link>
          <nav className="landing-nav-links" aria-label={t('landing.nav.label')}>
            <a href="#funciones">{t('landing.nav.features')}</a>
            <a href="#como-funciona">{t('landing.nav.how')}</a>
          </nav>
          <div className="landing-nav-actions">
            <LanguageSelector />
            <Link to={LOGIN_URL} className="landing-nav-login">{t('auth.login')}</Link>
            <Link to={CREATE_URL} className="landing-btn landing-btn--primary landing-btn--sm">
              {t('landing.cta.create')}
            </Link>
          </div>
        </div>
      </header>

      <main id="contenido">
        {/* ── Portada ── */}
        <section className="landing-hero">
          <div className="landing-container landing-hero-inner">
            <div className="landing-hero-text">
              <Eyebrow>{t('landing.hero.eyebrow')}</Eyebrow>
              <h1 className="landing-hero-title">
                {t('landing.hero.title1')}
                <br />
                <em>{t('landing.hero.title2')}</em>
              </h1>
              <p className="landing-hero-lead">{t('landing.hero.lead')}</p>
              <div className="landing-hero-actions">
                <Link to={CREATE_URL} className="landing-btn landing-btn--primary">
                  {t('landing.cta.createFree')}
                  <IconArrowRight aria-hidden />
                </Link>
                <Link to={LOGIN_URL} className="landing-btn landing-btn--ghost">
                  {t('landing.cta.haveAccount')}
                </Link>
              </div>
              <ul className="landing-hero-checks">
                {['noInstall', 'languages', 'anyDevice'].map((key) => (
                  <li key={key}>
                    <IconCheck aria-hidden />
                    {t(`landing.hero.checks.${key}`)}
                  </li>
                ))}
              </ul>
            </div>
            <HeroMockup t={t} />
          </div>
        </section>

        {/* ── Cinta ── */}
        <div className="landing-ticker" aria-hidden>
          <div className="landing-ticker-track">
            {[0, 1].map((copy) => (
              <div key={copy} className="landing-ticker-group">
                {TICKER.map((key) => (
                  <span key={key}>{t(`landing.ticker.${key}`)}</span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* ── Lo esencial ── */}
        <section id="funciones" className="landing-section">
          <div className="landing-container">
            <Eyebrow>{t('landing.core.eyebrow')}</Eyebrow>
            <h2 className="landing-title">
              {t('landing.core.title1')} <em>{t('landing.core.title2')}</em>
            </h2>

            <div className="landing-core">
              <article className="landing-core-card">
                <h3>{t('landing.core.rollCall.title')}</h3>
                <p>{t('landing.core.rollCall.desc')}</p>
                <ul className="landing-demo landing-demo--list" aria-hidden>
                  {ROLL_CALL.map((row) => (
                    <li key={row.name} className={row.present ? 'is-on' : ''}>
                      <span className="landing-demo-avatar"><IconUser /></span>
                      <span className="landing-demo-name">{row.name}</span>
                      <span className="landing-demo-tag">{t(`landing.sections.${row.section}`)}</span>
                      <span className="landing-demo-check">{row.present && <IconCheck />}</span>
                    </li>
                  ))}
                  <li className="landing-demo-total">
                    <span>{t('landing.core.rollCall.total')}</span>
                    <strong>32 / 37</strong>
                  </li>
                </ul>
              </article>

              <article className="landing-core-card">
                <h3>{t('landing.core.lineup.title')}</h3>
                <p>{t('landing.core.lineup.desc')}</p>
                <ul className="landing-demo landing-demo--bars" aria-hidden>
                  {LINEUP.map((row) => (
                    <li key={row.section}>
                      <span className="landing-demo-name">{t(`landing.sections.${row.section}`)}</span>
                      <span className="landing-demo-meter">
                        <i style={{ width: `${(row.filled / row.total) * 100}%` }} />
                      </span>
                      <strong>{row.filled}/{row.total}</strong>
                    </li>
                  ))}
                </ul>
              </article>

              <article className="landing-core-card">
                <h3>{t('landing.core.inventory.title')}</h3>
                <p>{t('landing.core.inventory.desc')}</p>
                <ul className="landing-demo landing-demo--list" aria-hidden>
                  {INVENTORY.map((row) => (
                    <li key={row.number} className={row.holder ? 'is-on' : ''}>
                      <span className="landing-demo-number">#{row.number}</span>
                      <span className="landing-demo-name">{t(`landing.items.${row.item}`)}</span>
                      <span className="landing-demo-tag">{row.holder || t('landing.core.inventory.free')}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>

        {/* ── Todo lo que incluye ── */}
        <section className="landing-section landing-section--band">
          <div className="landing-container">
            <Eyebrow>{t('landing.features.eyebrow')}</Eyebrow>
            <h2 className="landing-title">{t('landing.features.title')}</h2>
            <ul className="landing-features">
              {FEATURES.map(({ id, icon: Icon }) => (
                <li key={id} className="landing-feature">
                  <span className="landing-feature-icon" aria-hidden><Icon /></span>
                  <h3>{t(`landing.features.${id}.title`)}</h3>
                  <p>{t(`landing.features.${id}.desc`)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Pasos ── */}
        <section id="como-funciona" className="landing-section">
          <div className="landing-container">
            <Eyebrow>{t('landing.steps.eyebrow')}</Eyebrow>
            <h2 className="landing-title">{t('landing.steps.title')}</h2>
            <ol className="landing-steps">
              {STEPS.map((id, index) => (
                <li key={id} className="landing-step">
                  <span className="landing-step-number" aria-hidden>{index + 1}</span>
                  <span className="landing-step-label">{t('landing.steps.step', { number: index + 1 })}</span>
                  <h3>{t(`landing.steps.${id}.title`)}</h3>
                  <p>{t(`landing.steps.${id}.desc`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Cierre ── */}
        <section className="landing-section landing-section--tight">
          <div className="landing-container">
            <div className="landing-final">
              <IconBadgeCheck className="landing-final-icon" aria-hidden />
              <h2 className="landing-title">
                {t('landing.final.title1')} <em>{t('landing.final.title2')}</em>
              </h2>
              <p>{t('landing.final.desc')}</p>
              <div className="landing-hero-actions">
                <Link to={CREATE_URL} className="landing-btn landing-btn--primary">
                  {t('landing.cta.createFree')}
                  <IconArrowRight aria-hidden />
                </Link>
                <Link to={JOIN_URL} className="landing-btn landing-btn--ghost">
                  {t('landing.cta.join')}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div>
            <Logo size={32} tone="light" />
            <p>{t('landing.footer.tagline')}</p>
          </div>
          <nav aria-label={t('landing.footer.label')}>
            <Link to={LOGIN_URL}>{t('auth.login')}</Link>
            <Link to={CREATE_URL}>{t('landing.cta.create')}</Link>
            <Link to={JOIN_URL}>{t('landing.cta.join')}</Link>
          </nav>
        </div>
        <div className="landing-container landing-footer-legal">© {year} FlowBand</div>
      </footer>
    </div>
  )
}
