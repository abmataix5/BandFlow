import { useTranslation } from 'react-i18next'

/** Insignia del estado de un presupuesto ("Caducado" si se envió y venció). */
export default function QuoteStatus({ quote }) {
  const { t } = useTranslation()
  const state = quote.caducado ? 'caducado' : quote.estado
  return <span className={`ct-status ct-status--${state}`}>{t(`contracting.states.${state}`)}</span>
}
