import { useTranslation } from 'react-i18next'
import { LogoMark } from '../Logo'
import './AppLoader.scss'

/**
 * Pantalla de carga de la app (arranque de sesión y carga diferida de páginas).
 * `inline` la adapta al área de contenido en lugar de ocupar toda la ventana.
 */
export default function AppLoader({ inline = false }) {
  const { t } = useTranslation()

  return (
    <div className={`app-loader ${inline ? 'app-loader--inline' : ''}`} role="status" aria-live="polite">
      <LogoMark size={inline ? 44 : 60} title="" className="app-loader-mark" />
      <span className="app-loader-text">{t('common.loading')}</span>
    </div>
  )
}
