import { IconCalendar, IconCash, IconHome, IconMusicBook, IconUser } from '../icons'

/** Navegación principal del área del músico (barra lateral y barra inferior del móvil). */
export const MEMBER_NAV = [
  { path: '/mi-banda', end: true, labelKey: 'myBand.nav.home', icon: IconHome },
  { path: '/mi-banda/actos', labelKey: 'myBand.nav.events', icon: IconCalendar },
  { path: '/mi-banda/partituras', labelKey: 'myBand.nav.scores', icon: IconMusicBook },
  { path: '/mi-banda/pagas', labelKey: 'myBand.nav.payouts', icon: IconCash },
  { path: '/mi-banda/perfil', labelKey: 'myBand.nav.profile', icon: IconUser },
]
