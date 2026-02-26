import { useAssociation } from '../../../contexts/AssociationContext'
import './ConfiguracionPage.scss'

export default function ConfiguracionPage() {
  const { currentAssociation } = useAssociation()
  const inviteCode = currentAssociation?.invite_code

  return (
    <div className="configuracion-page">
      <h1>Configuración</h1>
      <p className="configuracion-desc">Ajustes generales de la asociación.</p>

      {inviteCode && (
        <div className="configuracion-invite">
          <h2>Código de invitación</h2>
          <p>Comparte este código para que otros usuarios se unan a la asociación.</p>
          <div className="configuracion-invite-code">
            <code>{inviteCode}</code>
          </div>
        </div>
      )}
    </div>
  )
}
