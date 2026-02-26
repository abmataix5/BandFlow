import './DashboardPage.scss'

export default function DashboardPage() {
  return (
    <div className="dashboard-page">
      <h1>Dashboard</h1>
      <p className="dashboard-welcome">Bienvenido al panel de administración de FlowBand.</p>
      <div className="dashboard-cards">
        <div className="dashboard-card">
          <span className="dashboard-card-label">Miembros</span>
          <span className="dashboard-card-value">—</span>
        </div>
        <div className="dashboard-card">
          <span className="dashboard-card-label">Eventos</span>
          <span className="dashboard-card-value">—</span>
        </div>
        <div className="dashboard-card">
          <span className="dashboard-card-label">Cuentas</span>
          <span className="dashboard-card-value">—</span>
        </div>
      </div>
    </div>
  )
}
