// lib/i18n/dashboard.ts
//
// Language of the dashboard shell (menu, bottom bar, overview). Spanish when
// the operator picked it in the account menu, or when their browser asks for
// Spanish and they never picked; English otherwise. Pages not translated yet
// stay in English.

export type DashLang = 'en' | 'es'

/** Set by the language switch in the account menu; wins over the browser. */
export const DASH_LANG_COOKIE = 'epure_dash_lang'

export function pickDashLang(cookieValue?: string | null, acceptLanguage?: string | null): DashLang {
  if (cookieValue === 'es' || cookieValue === 'en') return cookieValue
  const first = (acceptLanguage ?? '').split(',')[0]?.trim().toLowerCase() ?? ''
  return first.startsWith('es') ? 'es' : 'en'
}

/** Spanish names for menu entries, keyed by the English label used in code. */
const NAV_ES: Record<string, string> = {
  Overview: 'Inicio',
  Calendar: 'Calendario',
  Bookings: 'Reservas',
  Jobs: 'Tareas',
  Fleet: 'Flota',
  Maintenance: 'Mantenimiento',
  Clients: 'Clientes',
  Customers: 'Todos los clientes',
  Consignments: 'Consignaciones',
  Reviews: 'Reseñas',
  Finance: 'Finanzas',
  Expenses: 'Gastos',
  Taxes: 'Impuestos',
  Reports: 'Reportes',
  'Profit & Loss': 'Ganancias y pérdidas',
  ROI: 'Retorno (ROI)',
  Utilization: 'Uso de la flota',
  'Seasonal Pricing': 'Precios por temporada',
  Marketing: 'Marketing',
  Integrations: 'Integraciones',
  Telematics: 'Telemática',
  'Live Map': 'Mapa en vivo',
  Trips: 'Viajes',
  Alerts: 'Alertas',
  Geofences: 'Geocercas',
  Devices: 'Dispositivos',
  Settings: 'Configuración',
  General: 'General',
  'Payments & Invoices': 'Pagos y facturas',
  'Billing & Plans': 'Plan y facturación',
  'Team & Roles': 'Equipo y roles',
  Notifications: 'Notificaciones',
  Security: 'Seguridad',
  'Rental Extras': 'Extras del alquiler',
  'Rental Agreement': 'Contrato de alquiler',
  'Custom Domain': 'Dominio propio',
  'API & Webhooks': 'API y webhooks',
  More: 'Más',
  'Day to day': 'Día a día',
  Business: 'Negocio',
  Account: 'Cuenta',
}

export function navLabel(label: string, lang: DashLang): string {
  return lang === 'es' ? NAV_ES[label] ?? label : label
}

/** Short strings the dashboard shell needs in both languages. */
export const SHELL_TEXT = {
  en: {
    newBooking: 'New booking',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    mainNav: 'Main',
    logOut: 'Log out',
    sendFeedback: 'Send feedback',
    switchLanguage: 'Español',
    switchLanguageHint: 'Ver el panel en español',
    admin: 'Admin',
    settingsNav: 'Settings sections',
  },
  es: {
    newBooking: 'Nueva reserva',
    openMenu: 'Abrir menú',
    closeMenu: 'Cerrar menú',
    mainNav: 'Principal',
    logOut: 'Cerrar sesión',
    sendFeedback: 'Enviar comentarios',
    switchLanguage: 'English',
    switchLanguageHint: 'Show the dashboard in English',
    admin: 'Admin',
    settingsNav: 'Secciones de configuración',
  },
} as const
