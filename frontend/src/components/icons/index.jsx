/**
 * Iconos de FlowBand.
 *
 * Set propio dibujado sobre una rejilla de 24px: trazo redondeado de 1.8 y un
 * relleno suave en dos tonos (`tone`) que les da el carácter de la marca.
 * Heredan el color del texto (`currentColor`) y escalan con `font-size`.
 */

const tone = { fill: 'currentColor', fillOpacity: 0.16, stroke: 'none' }
const solid = { fill: 'currentColor', stroke: 'none' }

function createIcon(displayName, content) {
  function Icon({ size = '1em', title, className = '', strokeWidth = 1.8, ...props }) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`fb-icon ${className}`.trim()}
        role={title ? 'img' : undefined}
        aria-hidden={title ? undefined : true}
        focusable="false"
        {...props}
      >
        {title ? <title>{title}</title> : null}
        {content}
      </svg>
    )
  }
  Icon.displayName = displayName
  return Icon
}

// ─── Navegación y secciones ────────────────────────────────────────────────

export const IconHome = createIcon('IconHome', (
  <>
    <path d="M6 10.5V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-8.5L12 5z" {...tone} />
    <path d="m4 11.5 8-7.5 8 7.5" />
    <path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9" />
    <path d="M10 20v-5h4v5" />
  </>
))

export const IconUsers = createIcon('IconUsers', (
  <>
    <circle cx="9" cy="8" r="3.2" {...tone} />
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 19.5c0-3.2 2.6-5.3 6-5.3s6 2.1 6 5.3" />
    <path d="M15.5 4.9a3.2 3.2 0 0 1 0 6.2" />
    <path d="M17.3 14.4c2.2.6 3.7 2.4 3.7 5.1" />
  </>
))

export const IconUser = createIcon('IconUser', (
  <>
    <circle cx="12" cy="8" r="3.6" {...tone} />
    <circle cx="12" cy="8" r="3.6" />
    <path d="M5 20c0-3.6 3-6 7-6s7 2.4 7 6" />
  </>
))

export const IconUserAdd = createIcon('IconUserAdd', (
  <>
    <circle cx="10" cy="8" r="3.6" {...tone} />
    <circle cx="10" cy="8" r="3.6" />
    <path d="M3 20c0-3.6 3-6 7-6 1.3 0 2.5.3 3.5.7" />
    <path d="M18 14v6M15 17h6" />
  </>
))

export const IconCalendar = createIcon('IconCalendar', (
  <>
    <path d="M4 10h16V7.5A2.5 2.5 0 0 0 17.5 5h-11A2.5 2.5 0 0 0 4 7.5z" {...tone} />
    <rect x="4" y="5" width="16" height="15" rx="2.5" />
    <path d="M4 10h16M8 3v4M16 3v4" />
    <path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" strokeWidth="2.2" />
  </>
))

export const IconClipboard = createIcon('IconClipboard', (
  <>
    <rect x="5" y="5" width="14" height="16" rx="2.5" {...tone} />
    <rect x="5" y="5" width="14" height="16" rx="2.5" />
    <rect x="9" y="3" width="6" height="4" rx="1.2" />
    <path d="M9 12h6M9 16h4" />
  </>
))

export const IconEuro = createIcon('IconEuro', (
  <>
    <circle cx="12" cy="12" r="9" {...tone} />
    <circle cx="12" cy="12" r="9" />
    <path d="M15.6 9a4.2 4.2 0 1 0 0 6" />
    <path d="M7.5 11h5.5M7.5 13.5h5" />
  </>
))

export const IconCash = createIcon('IconCash', (
  <>
    <rect x="3" y="7" width="18" height="10" rx="2" {...tone} />
    <rect x="3" y="7" width="18" height="10" rx="2" />
    <circle cx="12" cy="12" r="2.4" />
    <path d="M6.5 12h.01M17.5 12h.01" strokeWidth="2.2" />
  </>
))

export const IconBox = createIcon('IconBox', (
  <>
    <path d="m4 7.5 8 4.5 8-4.5L12 3z" {...tone} />
    <path d="M12 3 4 7.5v9l8 4.5 8-4.5v-9z" />
    <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
  </>
))

export const IconSettings = createIcon('IconSettings', (
  <>
    <circle cx="15" cy="7" r="2.2" {...tone} />
    <circle cx="9" cy="12" r="2.2" {...tone} />
    <circle cx="16" cy="17" r="2.2" {...tone} />
    <path d="M4 7h8.8M17.2 7H20M4 12h2.8M11.2 12H20M4 17h9.8M18.2 17H20" />
    <circle cx="15" cy="7" r="2.2" />
    <circle cx="9" cy="12" r="2.2" />
    <circle cx="16" cy="17" r="2.2" />
  </>
))

export const IconBell = createIcon('IconBell', (
  <>
    <path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2h-15z" {...tone} />
    <path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2h-15z" />
    <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
  </>
))

export const IconSparkles = createIcon('IconSparkles', (
  <>
    <path d="M10 3.5l1.6 4.4a3 3 0 0 0 1.8 1.8l4.4 1.6-4.4 1.6a3 3 0 0 0-1.8 1.8L10 19.1l-1.6-4.4a3 3 0 0 0-1.8-1.8L2.2 11.3l4.4-1.6a3 3 0 0 0 1.8-1.8z" {...tone} />
    <path d="M10 3.5l1.6 4.4a3 3 0 0 0 1.8 1.8l4.4 1.6-4.4 1.6a3 3 0 0 0-1.8 1.8L10 19.1l-1.6-4.4a3 3 0 0 0-1.8-1.8L2.2 11.3l4.4-1.6a3 3 0 0 0 1.8-1.8z" />
    <path d="M18.5 2.5v4M16.5 4.5h4" />
  </>
))

/** Corchea: el avatar de Batutín, el asistente. */
export const IconMusicNote = createIcon('IconMusicNote', (
  <>
    <ellipse cx="8.5" cy="17.5" rx="3" ry="2.4" transform="rotate(-20 8.5 17.5)" {...solid} />
    <path d="M11.3 16.6V4c2.4.6 5.7 2.4 5.7 5.6" />
  </>
))

/** Código QR: fichaje de asistencia. */
export const IconQr = createIcon('IconQr', (
  <>
    <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" {...tone} />
    <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" />
    <path d="M6.5 6.5h1v1h-1zM16.5 6.5h1v1h-1zM6.5 16.5h1v1h-1z" {...solid} />
    <path d="M14 14h2.5v2.5M20 14v.01M14 20h.01M17 17h3v3h-3" />
  </>
))

/** Libro de partituras: repertorio. */
export const IconMusicBook = createIcon('IconMusicBook', (
  <>
    <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z" {...tone} />
    <path d="M5 19.5v-15A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5 1.5 1.5 0 0 0 6.5 21H19" />
    <path d="M13.5 13.2V7l3 .9" />
    <ellipse cx="12" cy="13.3" rx="1.6" ry="1.3" {...solid} />
  </>
))

/** Contrato / presupuesto firmado. */
export const IconContract = createIcon('IconContract', (
  <>
    <path d="M6 3h9l4 4v14H6z" {...tone} />
    <path d="M6 3h9l4 4v14H6zM15 3v4h4" />
    <path d="M9 10h7M9 13.5h7M9 17.5c1-1.2 1.8-1.2 2.4 0s1.4 1.2 2.2-.2" />
  </>
))

/** Banco / remesa de recibos. */
export const IconBank = createIcon('IconBank', (
  <>
    <path d="M3.5 9 12 4l8.5 5z" {...tone} />
    <path d="M3.5 9 12 4l8.5 5zM5 9v8M9.5 9v8M14.5 9v8M19 9v8M3 20h18" />
  </>
))

export const IconSend = createIcon('IconSend', (
  <>
    <path d="M4 12L20 4l-5 16-3-7z" {...tone} />
    <path d="M4 12L20 4l-5 16-3-7z" />
    <path d="M12 13l8-9" />
  </>
))

export const IconGlobe = createIcon('IconGlobe', (
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" {...tone} />
    <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
  </>
))

export const IconLogout = createIcon('IconLogout', (
  <>
    <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
    <path d="m15 8 4 4-4 4M19 12H9" />
  </>
))

export const IconLogin = createIcon('IconLogin', (
  <>
    <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
    <path d="m9 8 4 4-4 4M13 12H3" />
  </>
))

export const IconMenu = createIcon('IconMenu', <path d="M4 7h16M4 12h16M4 17h10" />)

// ─── Acciones ──────────────────────────────────────────────────────────────

export const IconClose = createIcon('IconClose', <path d="m6 6 12 12M18 6 6 18" />)
export const IconCheck = createIcon('IconCheck', <path d="m5 12.5 4.5 4.5L19 7.5" />)
export const IconPlus = createIcon('IconPlus', <path d="M12 5v14M5 12h14" />)

export const IconChevronDown = createIcon('IconChevronDown', <path d="m6 9 6 6 6-6" />)
export const IconChevronUp = createIcon('IconChevronUp', <path d="m6 15 6-6 6 6" />)
export const IconChevronLeft = createIcon('IconChevronLeft', <path d="m15 6-6 6 6 6" />)
export const IconChevronRight = createIcon('IconChevronRight', <path d="m9 6 6 6-6 6" />)
export const IconArrowLeft = createIcon('IconArrowLeft', <path d="M19 12H5M11 6l-6 6 6 6" />)
export const IconArrowRight = createIcon('IconArrowRight', <path d="M5 12h14M13 6l6 6-6 6" />)

export const IconSearch = createIcon('IconSearch', (
  <>
    <circle cx="11" cy="11" r="6.5" {...tone} />
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </>
))

export const IconFilter = createIcon('IconFilter', (
  <>
    <path d="M4 5h16l-6 7.5V19l-4-2v-4.5z" {...tone} />
    <path d="M4 5h16l-6 7.5V19l-4-2v-4.5z" />
  </>
))

export const IconEdit = createIcon('IconEdit', (
  <>
    <path d="m4 20 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" {...tone} />
    <path d="m4 20 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" />
    <path d="m14.5 6.5 3 3" />
  </>
))

export const IconTrash = createIcon('IconTrash', (
  <>
    <path d="m6 7 1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12z" {...tone} />
    <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    <path d="m6 7 1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
    <path d="M10 11v6M14 11v6" />
  </>
))

export const IconDownload = createIcon('IconDownload', (
  <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
))

export const IconCopy = createIcon('IconCopy', (
  <>
    <rect x="8" y="8" width="12" height="12" rx="2.2" {...tone} />
    <rect x="8" y="8" width="12" height="12" rx="2.2" />
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </>
))

export const IconLink = createIcon('IconLink', (
  <>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </>
))

export const IconShare = createIcon('IconShare', (
  <>
    <circle cx="6" cy="12" r="2.6" {...tone} />
    <circle cx="17.5" cy="6" r="2.6" {...tone} />
    <circle cx="17.5" cy="18" r="2.6" {...tone} />
    <path d="m8.3 10.8 6.9-3.6M8.3 13.2l6.9 3.6" />
    <circle cx="6" cy="12" r="2.6" />
    <circle cx="17.5" cy="6" r="2.6" />
    <circle cx="17.5" cy="18" r="2.6" />
  </>
))

export const IconKey = createIcon('IconKey', (
  <>
    <circle cx="8" cy="15.5" r="4" {...tone} />
    <circle cx="8" cy="15.5" r="4" />
    <path d="m11 12.5 8.5-8.5M16.5 7l2.5 2.5M14 9.5l2 2" />
  </>
))

// ─── Estado ────────────────────────────────────────────────────────────────

export const IconClock = createIcon('IconClock', (
  <>
    <circle cx="12" cy="12" r="9" {...tone} />
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5V12l3 2" />
  </>
))

export const IconCheckCircle = createIcon('IconCheckCircle', (
  <>
    <circle cx="12" cy="12" r="9" {...tone} />
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12.5 2.8 2.8L16 9.8" />
  </>
))

export const IconXCircle = createIcon('IconXCircle', (
  <>
    <circle cx="12" cy="12" r="9" {...tone} />
    <circle cx="12" cy="12" r="9" />
    <path d="m9 9 6 6M15 9l-6 6" />
  </>
))

export const IconBan = createIcon('IconBan', (
  <>
    <circle cx="12" cy="12" r="9" {...tone} />
    <circle cx="12" cy="12" r="9" />
    <path d="m5.7 5.7 12.6 12.6" />
  </>
))

export const IconPause = createIcon('IconPause', (
  <>
    <circle cx="12" cy="12" r="9" {...tone} />
    <circle cx="12" cy="12" r="9" />
    <path d="M10 9v6M14 9v6" />
  </>
))

export const IconPulse = createIcon('IconPulse', (
  <>
    <circle cx="12" cy="12" r="2.2" {...solid} />
    <path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4" />
    <path d="M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2" opacity="0.45" />
  </>
))

export const IconBadgeCheck = createIcon('IconBadgeCheck', (
  <>
    <path d="M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7z" {...tone} />
    <path d="M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7z" />
    <path d="m8.5 12.3 2.5 2.5 4.5-4.8" />
  </>
))

export const IconShield = createIcon('IconShield', (
  <>
    <path d="m12 3 7 3v5c0 4.5-2.9 8.3-7 10-4.1-1.7-7-5.5-7-10V6z" {...tone} />
    <path d="m12 3 7 3v5c0 4.5-2.9 8.3-7 10-4.1-1.7-7-5.5-7-10V6z" />
    <path d="m9 12 2.2 2.2L15 10.5" />
  </>
))

export const IconStar = createIcon('IconStar', (
  <path
    d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"
    fill="currentColor"
  />
))

// ─── Datos y contacto ──────────────────────────────────────────────────────

export const IconMail = createIcon('IconMail', (
  <>
    <rect x="3" y="5" width="18" height="14" rx="2.5" {...tone} />
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="m3.5 7.5 8.5 6 8.5-6" />
  </>
))

export const IconPhone = createIcon('IconPhone', (
  <>
    <path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3C10 21 3 14 3 6a3 3 0 0 1 3-3z" {...tone} />
    <path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3C10 21 3 14 3 6a3 3 0 0 1 3-3z" />
  </>
))

export const IconPin = createIcon('IconPin', (
  <>
    <path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z" {...tone} />
    <path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </>
))

export const IconMap = createIcon('IconMap', (
  <>
    <path d="M9 4v13l6 2.5v-13z" {...tone} />
    <path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5z" />
    <path d="M9 4v13M15 6.5v13" />
  </>
))

export const IconFlag = createIcon('IconFlag', (
  <>
    <path d="M5 5h11l-2 4 2 4H5z" {...tone} />
    <path d="M5 21V4M5 5h11l-2 4 2 4H5" />
  </>
))

export const IconHash = createIcon('IconHash', <path d="M9.5 4 7.5 20M16.5 4l-2 16M4 9h16.5M3.5 15H20" />)

export const IconBuilding = createIcon('IconBuilding', (
  <>
    <path d="M6 21V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v16z" {...tone} />
    <path d="M4 21h16M6 21V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v16" />
    <path d="M9.5 8h1M13.5 8h1M9.5 12h1M13.5 12h1M10.5 21v-4h3v4" />
  </>
))

export const IconLibrary = createIcon('IconLibrary', (
  <>
    <path d="m3 9 9-5 9 5z" {...tone} />
    <path d="m3 9 9-5 9 5zM6 9v8M10 9v8M14 9v8M18 9v8M4 17h16M3 20h18" />
  </>
))

export const IconIdCard = createIcon('IconIdCard', (
  <>
    <rect x="3" y="5" width="18" height="14" rx="2.5" {...tone} />
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <circle cx="8.5" cy="10.5" r="1.9" />
    <path d="M5.5 15.8c.5-1.5 1.6-2.2 3-2.2s2.5.7 3 2.2M14.5 10h3.5M14.5 14h2.5" />
  </>
))

export const IconCode = createIcon('IconCode', <path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />)

export const IconStack = createIcon('IconStack', (
  <>
    <path d="m12 4 8 4-8 4-8-4z" {...tone} />
    <path d="m12 4 8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4" />
  </>
))

export const IconDocument = createIcon('IconDocument', (
  <>
    <path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" {...tone} />
    <path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </>
))

export const IconPaperclip = createIcon('IconPaperclip', (
  <path d="m20 11.5-8 8a5 5 0 0 1-7-7L13.5 4a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L15 7" />
))

export const IconPhoto = createIcon('IconPhoto', (
  <>
    <rect x="3" y="5" width="18" height="14" rx="2.5" {...tone} />
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <circle cx="8.5" cy="10" r="1.6" />
    <path d="m21 15-5-5-9 9" />
  </>
))

export const IconTag = createIcon('IconTag', (
  <>
    <path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9z" {...tone} />
    <path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9z" />
    <circle cx="8" cy="8" r="1.4" />
  </>
))

export const IconGrid = createIcon('IconGrid', (
  <>
    <rect x="4" y="4" width="7" height="7" rx="1.8" {...tone} />
    <rect x="13" y="13" width="7" height="7" rx="1.8" {...tone} />
    <rect x="4" y="4" width="7" height="7" rx="1.8" />
    <rect x="13" y="4" width="7" height="7" rx="1.8" />
    <rect x="4" y="13" width="7" height="7" rx="1.8" />
    <rect x="13" y="13" width="7" height="7" rx="1.8" />
  </>
))

export const IconList = createIcon('IconList', (
  <>
    <path d="M9 7h11M9 12h11M9 17h11" />
    <path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01" strokeWidth="2.6" />
  </>
))

// ─── Eventos: transporte y uniformidad ─────────────────────────────────────

export const IconBus = createIcon('IconBus', (
  <>
    <path d="M4 11h16V6.5A2.5 2.5 0 0 0 17.5 4h-11A2.5 2.5 0 0 0 4 6.5z" {...tone} />
    <rect x="4" y="4" width="16" height="13" rx="2.5" />
    <path d="M4 11h16M7 17v2.5M17 17v2.5" />
    <path d="M7.5 14h.01M16.5 14h.01" strokeWidth="2.4" />
  </>
))

export const IconCar = createIcon('IconCar', (
  <>
    <path d="m5 12 1.6-4.2A2 2 0 0 1 8.5 6.5h7a2 2 0 0 1 1.9 1.3L19 12z" {...tone} />
    <path d="M4 17v-4l2.1-5.2a2 2 0 0 1 1.9-1.3h8a2 2 0 0 1 1.9 1.3L20 13v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
    <path d="M5 12h14" />
    <path d="M7.5 14.2h.01M16.5 14.2h.01" strokeWidth="2.4" />
  </>
))

export const IconShirt = createIcon('IconShirt', (
  <>
    <path d="m8 4 4 2 4-2 5 3-2 4-2-1v9a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-9l-2 1-2-4z" {...tone} />
    <path d="m8 4 4 2 4-2 5 3-2 4-2-1v9a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-9l-2 1-2-4z" />
  </>
))

// ─── Música e instrumentos ─────────────────────────────────────────────────

/** Corcheas: icono genérico de música. */
export const IconNote = createIcon('IconNote', (
  <>
    <circle cx="6.5" cy="18" r="2.5" {...tone} />
    <circle cx="16.5" cy="16" r="2.5" {...tone} />
    <path d="M9 18V6l10-2v12" />
    <path d="M9 9.5 19 7.5" />
    <circle cx="6.5" cy="18" r="2.5" />
    <circle cx="16.5" cy="16" r="2.5" />
  </>
))

/** Viento metal: trompeta. */
export const IconTrumpet = createIcon('IconTrumpet', (
  <>
    <path d="M14 10.5c2.7-.3 4.7-1.4 6.5-3.5v10c-1.8-2.1-3.8-3.2-6.5-3.5z" {...tone} />
    <path d="M3.5 10.5H14c2.7-.3 4.7-1.4 6.5-3.5v10c-1.8-2.1-3.8-3.2-6.5-3.5H3.5z" />
    <path d="M3.5 9v6M7 13.5V18M10 13.5V18M6 18h5M7 10.5V8.5M10 10.5V8.5" />
  </>
))

/** Viento madera: clarinete. */
export const IconClarinet = createIcon('IconClarinet', (
  <>
    <path d="m4 20 1.5-5L15 5.5l3.5 3.5L9 18.5z" {...tone} />
    <path d="m4 20 1.5-5L15 5.5l3.5 3.5L9 18.5z" />
    <path d="m15 5.5 2.5-2.5L21 6.5 18.5 9" />
    <path d="M9.5 13.5h.01M11.8 11.2h.01M14.1 8.9h.01" strokeWidth="2.4" />
  </>
))

/** Percusión: caja / tambor. */
export const IconDrum = createIcon('IconDrum', (
  <>
    <ellipse cx="12" cy="9" rx="8" ry="3" {...tone} />
    <ellipse cx="12" cy="9" rx="8" ry="3" />
    <path d="M4 9v7c0 1.7 3.6 3 8 3s8-1.3 8-3V9" />
    <path d="M8 11.7v6.8M12 12v7M16 11.7v6.8M15.5 2.5l-3 4.5M19.5 3.5 15 7" />
  </>
))

/** Cuerda. */
export const IconStrings = createIcon('IconStrings', (
  <>
    <circle cx="8.5" cy="15.5" r="5" {...tone} />
    <circle cx="8.5" cy="15.5" r="5" />
    <circle cx="8.5" cy="15.5" r="1.5" />
    <path d="m12 12 6.5-6.5M17 3.5l3.5 3.5M16 8l2 2" />
  </>
))

/** Teclado. */
export const IconPiano = createIcon('IconPiano', (
  <>
    <rect x="3" y="5" width="18" height="14" rx="2.5" {...tone} />
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M9 13v6M15 13v6" />
    <rect x="7.3" y="5" width="3.4" height="8" rx="0.8" {...solid} />
    <rect x="13.3" y="5" width="3.4" height="8" rx="0.8" {...solid} />
  </>
))

/** Atril con partitura: conciertos y ensayos. */
export const IconScore = createIcon('IconScore', (
  <>
    <path d="M5 4h14v10H5z" {...tone} />
    <path d="M5 4h14v10H5zM12 14v6M8.5 20.5h7" />
    <path d="M8 7.5h8M8 10.5h8" />
    <circle cx="10" cy="10.5" r="0.9" {...solid} />
    <circle cx="14" cy="7.5" r="0.9" {...solid} />
  </>
))

/** Pasacalle: banda en la calle. */
export const IconParade = createIcon('IconParade', (
  <>
    <path d="M5 21 9 6h6l4 15z" {...tone} />
    <path d="M5 21 9 6h6l4 15M12 9v2M12 14v2.5M12 19v2" />
    <path d="M9.5 3.5h5" />
  </>
))
