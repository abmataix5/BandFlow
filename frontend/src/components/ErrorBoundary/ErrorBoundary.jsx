import { Component } from 'react'
import i18n from '../../i18n/i18n'
import { LogoMark } from '../Logo'
import './ErrorBoundary.scss'

/**
 * Evita la pantalla en blanco si un componente falla al renderizar:
 * muestra un mensaje y permite recargar.
 */
export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('Error de renderizado', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="error-boundary" role="alert">
        <LogoMark size={56} title="" />
        <h1>{i18n.t('common.errorTitle')}</h1>
        <p>{i18n.t('common.errorDesc')}</p>
        <button type="button" className="fb-btn fb-btn--primary" onClick={() => window.location.reload()}>
          {i18n.t('common.reload')}
        </button>
      </div>
    )
  }
}
