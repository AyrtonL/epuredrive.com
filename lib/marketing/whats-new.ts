// What shipped and when, for the "NEW" pill on the home page and the
// /whats-new (EN) and /es/novedades (ES) pages. Newest first. Add an entry
// when a feature operators can see goes live; leave out internal fixes.

export type WhatsNewLang = 'en' | 'es'

export interface WhatsNewEntry {
  /** Day it went live, YYYY-MM-DD */
  date: string
  title: Record<WhatsNewLang, string>
  body: Record<WhatsNewLang, string>
}

export const WHATS_NEW: WhatsNewEntry[] = [
  {
    date: '2027-01-02',
    title: { en: 'A clearer owner portal, in English or Spanish', es: 'Un portal de dueños más claro, en inglés o español' },
    body: {
      en: 'Owners now open their portal on an overview: what is still to be paid to them, what they already got, and their totals since the start, this year and per car. Each month shows how their share is calculated. Pick each owner\'s language in Consignments > Portal; they can also switch on the page.',
      es: 'Tus dueños ahora abren su portal con un resumen: lo pendiente de pago, lo que ya cobraron y sus totales desde el inicio, del año y por auto. Cada mes muestra cómo se calcula su parte. Elige el idioma de cada dueño en Consignaciones > Portal; ellos también pueden cambiarlo en la página.',
    },
  },
  {
    date: '2026-12-15',
    title: { en: 'Cars you rent from someone else', es: 'Autos que alquilas a otros' },
    body: {
      en: 'Add a car you rent in to cover a booking, with what you pay per day. Each booking on it adds that cost to Expenses, so you see the real profit, and the car stays off your booking site unless you show it.',
      es: 'Agrega un auto que alquilas a otro para cubrir una reserva, con lo que pagas por día. Cada reserva en ese auto suma ese costo a Gastos, así ves la ganancia real, y el auto no aparece en tu sitio de reservas salvo que lo muestres.',
    },
  },
  {
    date: '2026-12-14',
    title: { en: 'Pickup reminder for your renters', es: 'Recordatorio de recogida para tus clientes' },
    body: {
      en: 'The day before a confirmed booking starts, your renter gets an email with the car, time and place, and a reminder to bring their license.',
      es: 'Un día antes de que empiece una reserva confirmada, tu cliente recibe un correo con el auto, la hora y el lugar, y un recordatorio de traer su licencia.',
    },
  },
  {
    date: '2026-12-14',
    title: { en: 'Zapier and Xero', es: 'Zapier y Xero' },
    body: {
      en: 'Send bookings and payments to Zapier from Settings > API, and download your bookings and expenses as a file Xero imports.',
      es: 'Manda reservas y pagos a Zapier desde Ajustes > API, y descarga tus reservas y gastos en un archivo que Xero importa.',
    },
  },
  {
    date: '2026-12-14',
    title: { en: 'Pickup and return photos', es: 'Fotos de entrega y devolución' },
    body: {
      en: 'Take photos of the car at handoff and when it comes back, right from the booking. They stay with the booking in case of a damage question.',
      es: 'Saca fotos del auto en la entrega y en la devolución, desde la misma reserva. Quedan guardadas con la reserva por si hay un reclamo de daños.',
    },
  },
  {
    date: '2026-12-14',
    title: { en: 'Weekly and monthly rates, minimum days and mileage', es: 'Tarifas semanales y mensuales, mínimo de días y millaje' },
    body: {
      en: 'Set a weekly or monthly price per car, a minimum rental length, and miles included per day with a fee for each extra mile.',
      es: 'Pon un precio semanal o mensual por auto, un mínimo de días de alquiler y las millas incluidas por día con un cargo por cada milla extra.',
    },
  },
  {
    date: '2026-12-14',
    title: { en: 'Import your past Turo trips', es: 'Importa tus viajes pasados de Turo' },
    body: {
      en: 'Upload the earnings file from Turo and your trip history, earnings and Turo cars show up in your dashboard.',
      es: 'Sube el archivo de ganancias de Turo y tu historial de viajes, tus ganancias y tus autos de Turo aparecen en el dashboard.',
    },
  },
  {
    date: '2026-12-11',
    title: { en: 'Daily jobs for your team', es: 'Tareas del día para tu equipo' },
    body: {
      en: 'One page with the day’s handoffs, returns and cleanings. Assign each one and tick it off when it’s done.',
      es: 'Una página con las entregas, devoluciones y limpiezas del día. Asigna cada una y márcala cuando esté hecha.',
    },
  },
  {
    date: '2026-12-11',
    title: { en: 'Owner payouts', es: 'Pagos a dueños' },
    body: {
      en: 'Record what you paid each car owner and see what you still owe. Owners see their payments in their portal.',
      es: 'Anota lo que le pagaste a cada dueño de auto y mira lo que todavía le debes. El dueño ve sus pagos en su portal.',
    },
  },
  {
    date: '2026-12-11',
    title: { en: 'Owner portal', es: 'Portal para dueños' },
    body: {
      en: 'Give each car owner a private page with their cars, bookings and monthly earnings. No login needed.',
      es: 'Dale a cada dueño de auto una página privada con sus autos, reservas y ganancias del mes. Sin usuario ni contraseña.',
    },
  },
  {
    date: '2026-12-11',
    title: { en: 'Renter ID check and deposit hold', es: 'Verificación de identidad y depósito retenido' },
    body: {
      en: 'Renters verify their driver’s license online, and the security deposit is held on their card, not charged.',
      es: 'El cliente verifica su licencia online y el depósito queda retenido en su tarjeta, sin cobrarse.',
    },
  },
  {
    date: '2026-12-11',
    title: { en: 'Renter insurance before pickup', es: 'Seguro del cliente antes del retiro' },
    body: {
      en: 'Renters send their carrier, policy number and insurance card photo through a link before they pick up the car.',
      es: 'El cliente manda su aseguradora, número de póliza y foto de la tarjeta del seguro por un link antes de retirar el auto.',
    },
  },
  {
    date: '2026-12-11',
    title: { en: 'Booking site in Spanish and English', es: 'Sitio de reservas en español e inglés' },
    body: {
      en: 'Your booking site and renter emails now follow the language the renter books in.',
      es: 'Tu sitio de reservas y los correos al cliente ahora salen en el idioma en que reserva.',
    },
  },
  {
    date: '2026-12-11',
    title: { en: 'Taxes charged on bookings', es: 'Impuestos cobrados en cada reserva' },
    body: {
      en: 'Set your sales and rental taxes once in Settings, and they’re added to every booking.',
      es: 'Configura tus impuestos una vez en Settings y se suman a cada reserva.',
    },
  },
  {
    date: '2026-12-10',
    title: { en: 'No platform fee, 30-day free trial', es: 'Sin comisión de la plataforma y 30 días de prueba' },
    body: {
      en: 'We no longer take a fee on online payments, and every new account gets 30 days of every feature.',
      es: 'Ya no cobramos comisión por pagos online, y cada cuenta nueva tiene 30 días con todas las funciones.',
    },
  },
]

/** Entries newest first (stable for the same day). */
export function latestWhatsNew(limit = WHATS_NEW.length): WhatsNewEntry[] {
  return [...WHATS_NEW]
    .map((e, i) => ({ e, i }))
    .sort((a, b) => (a.e.date === b.e.date ? a.i - b.i : a.e.date < b.e.date ? 1 : -1))
    .slice(0, limit)
    .map(({ e }) => e)
}

/** "December 11, 2026" / "11 de diciembre de 2026", read as a calendar day. */
export function formatWhatsNewDate(date: string, lang: WhatsNewLang): string {
  const [y, m, d] = date.split('-').map(Number)
  const day = new Date(Date.UTC(y, m - 1, d))
  return day.toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}
