/**
 * Reparto de un acto de calle. Es la misma regla que aplica la API
 * (App\Services\PayoutCalculator); aquí solo se usa para la vista previa
 * mientras se rellena el cobro. Lo que cuenta es lo que calcula la API.
 *
 *   importe − transporte = base → la banda se queda su % → el resto es el bote
 *   bote ÷ participantes = cuota → cada músico cobra cuota × su % de cobro
 *   lo que sobra por los % es beneficio de la banda
 *   el dinero de los coches va íntegro a cada conductor
 *
 * Todo en céntimos; cada parte se redondea hacia abajo.
 */
const cents = (value) => Math.round((Number(value) || 0) * 100)
const euros = (value) => value / 100

export function computeEventPayout({ importe, transporte, costeTransporte, numCoches, precioCoche, porcentajeBanda, members = [] }) {
  const income = cents(importe)
  const usesCars = transporte === 'coche' && precioCoche !== '' && precioCoche != null
  const drivers = usesCars ? members.filter((m) => m.conductor) : []
  const carPrice = usesCars ? cents(precioCoche) : 0
  const cars = usesCars ? Math.max(Number(numCoches) || 0, drivers.length) : 0

  let transport = 0
  if (usesCars) transport = cars * carPrice
  else if (['bus', 'coche'].includes(transporte)) transport = cents(costeTransporte)
  transport = Math.min(transport, income)

  const base = income - transport
  const bandPercent = Number(porcentajeBanda) || 0
  const band = Math.round((base * bandPercent) / 100)
  const pot = base - band

  const rollCallTaken = members.some((m) => m.asistio !== null && m.asistio !== undefined)
  const participants = rollCallTaken
    ? members.filter((m) => m.asistio === true)
    : members.filter((m) => m.estado === 'confirmado')
  const quota = participants.length > 0 ? pot / participants.length : 0

  const lines = new Map()
  let distributed = 0
  for (const m of participants) {
    const percent = Math.max(0, Math.min(100, Number(m.payment_percentage ?? 100)))
    const share = Math.floor((quota * percent) / 100)
    distributed += share
    lines.set(m.id, { id: m.id, name: m.name, percent, participates: true, share, car: 0 })
  }

  let carsPaid = 0
  for (const d of drivers) {
    const line = lines.get(d.id) ?? { id: d.id, name: d.name, percent: Number(d.payment_percentage ?? 100), participates: false, share: 0 }
    lines.set(d.id, { ...line, car: carPrice, driver: true })
    carsPaid += carPrice
  }
  const carsUnassigned = Math.max(0, cars * carPrice - carsPaid)
  const surplus = pot - distributed

  return {
    transport: euros(transport),
    cars,
    base: euros(base),
    band: euros(band),
    pot: euros(pot),
    participants: participants.length,
    rollCallTaken,
    quota: euros(Math.floor(quota)),
    distributed: euros(distributed),
    surplus: euros(surplus),
    carsPaid: euros(carsPaid),
    carsUnassigned: euros(carsUnassigned),
    bandProfit: euros(band + surplus + carsUnassigned),
    lines: [...lines.values()]
      .map((l) => ({ ...l, share: euros(l.share), car: euros(l.car), total: euros(l.share + l.car) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  }
}
