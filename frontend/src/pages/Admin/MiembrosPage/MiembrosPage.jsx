import { useState, useEffect } from 'react'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { fetchMembers } from '../../../services/associations/associationService'
import { HiUser, HiMail, HiPhone } from 'react-icons/hi'
import './MiembrosPage.scss'

export default function MiembrosPage() {
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!currentAssociation || !token) return
    setLoading(true)
    setError('')
    fetchMembers(token, currentAssociation.slug)
      .then(setMembers)
      .catch((err) => {
        setError(err.message)
        setMembers([])
      })
      .finally(() => setLoading(false))
  }, [currentAssociation?.id, currentAssociation?.slug, token])

  return (
    <div className="miembros-page">
      <h1>Miembros</h1>
      <p className="miembros-desc">Personas que forman parte de tu asociación.</p>

      {error && <div className="miembros-error">{error}</div>}

      {loading ? (
        <p className="miembros-muted">Cargando...</p>
      ) : members.length === 0 ? (
        <p className="miembros-muted">Aún no hay miembros. Puedes invitar a personas compartiendo el código de la asociación.</p>
      ) : (
        <div className="miembros-grid">
          {members.map((member) => (
            <div key={member.id} className="miembros-card">
              <div className="miembros-card-avatar">
                <HiUser />
              </div>
              <div className="miembros-card-info">
                <h3>{member.name}</h3>
                <span className={`miembros-role miembros-role--${member.role}`}>
                  {member.role === 'admin' ? 'Administrador' : 'Miembro'}
                </span>
                <div className="miembros-card-detail">
                  <HiMail />
                  <span>{member.email}</span>
                </div>
                {member.phone && (
                  <div className="miembros-card-detail">
                    <HiPhone />
                    <span>{member.phone}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
