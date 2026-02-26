import { useAssociation } from '../../../contexts/AssociationContext'
import './ConfiguracionPage.scss'

export default function ConfiguracionPage() {
  const { currentAssociation } = useAssociation()
  const slug = currentAssociation?.slug

  return (
    <div className="configuracion-page">
      <h1>Configuración</h1>
      <p className="configuracion-desc">Ajustes generales de la asociación.</p>

      {slug && (
        <div className="configuracion-invite">
          <h2>Código para compartir</h2>
          <p>Comparte este código con las personas que quieran unirse. Revisa las solicitudes en el menú Solicitudes de entrada.</p>
          <div className="configuracion-invite-code">
            <code>{slug}</code>
          </div>
        </div>
      )}
    </div>
  )
}
