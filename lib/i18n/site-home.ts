// lib/i18n/site-home.ts
//
// Words on a company's public home page (hero buttons, How it works,
// The experience, Concierge form) in English and Spanish. Text the company
// typed in its settings stays as typed, except the stock template copy the
// settings offer, which we translate when it is left unchanged.

import type { ExperiencePillar, HowItWorksStep } from '@/lib/supabase/types'
import type { SiteLang } from './site'

const EN = {
  // Hero
  taglineFallback: 'Premium Vehicles, Direct Booking.',
  descriptionFallback: (n: number, company: string) =>
    `Browse ${n} vehicle${n !== 1 ? 's' : ''} available from ${company}. No hidden costs — book directly.`,
  browseFleet: 'Browse Fleet',
  contactUs: 'Contact Us',
  statVehicles: 'Vehicles',
  statSupport: 'Support',
  statPickupSpots: 'Pickup spots',
  statFreeValue: 'Free',
  statFreeLabel: 'Pickup',
  statInstantValue: 'Instant',
  statInstantLabel: 'Booking',

  // How it works
  howEyebrow: 'How It Works',
  howTitle1: 'From browse',
  howTitle2: 'to keys in hand.',
  howIntro: (company: string) => `Renting with ${company} is designed to be effortless — here's what to expect.`,

  // The experience
  expEyebrow: 'The Experience',
  expTitle1: 'Beyond the',
  expTitle2: 'ordinary rental.',
  expIntro: (company: string) =>
    `${company} redefines what it means to rent. Every interaction is curated — from the first message to the final mile.`,
  statVehiclesAvailable: 'Vehicles Available',
  statStartingPerDay: 'Starting / Day',
  statConcierge: 'Concierge Support',
  statVerified: 'Verified Fleet',
  rateEyebrow: 'Rate Comparison',
  rateTitle: 'Direct beats platform — every time.',
  bestValue: 'Best Value',
  directBooking: 'Direct Booking',
  perDay: '/day',
  noPlatformFees: 'No platform fees',
  turoPlatform: 'Turo Platform',
  turoFee: '~28% guest service fee',
  youSave: 'You Save',
  directAdvantage: 'Direct advantage',
  rateFootnote: '* Turo guest service fee varies 10–28% depending on trip value. Comparison based on starting daily rate.',
  pickupEyebrow: 'Pickup & Delivery',
  pickupTitle: 'We come to you.',
  free: 'Free',
  deliveryWhere: 'Your home, hotel or office',
  viewOnMaps: 'View on Google Maps',

  // Concierge
  conEyebrow: 'Concierge',
  conTitle1: 'Let us craft',
  conTitle2: 'your experience.',
  conIntro: "Whether you're planning a special occasion, need a corporate fleet, or want to consign your vehicle — our team responds within the hour.",
  conFast: 'Response within 1 hour',
  conPrivate: 'Your details stay private',
  conTailored: 'Tailored to your needs',
  fullName: 'Full Name *',
  namePlaceholder: 'Your name',
  phone: 'Phone',
  email: 'Email *',
  emailPlaceholder: 'you@example.com',
  serviceType: 'Service Type',
  services: {
    '': 'Select a service...',
    'Daily Rental': 'Daily Rental',
    'Weekend Getaway': 'Weekend Getaway',
    'Corporate / Event': 'Corporate / Event',
    'Photoshoot / Film': 'Photoshoot / Film',
    'Long-Term Rental': 'Long-Term Rental',
    Consignment: 'Consign My Vehicle',
    Other: 'Other Inquiry',
  } as Record<string, string>,
  vehicleOfInterest: 'Vehicle of Interest',
  anyVehicle: 'Any / Not sure yet',
  message: 'Message',
  messagePlaceholder: 'Tell us about the occasion, dates, or anything else we should know...',
  sendError: 'Something went wrong. Please try again.',
  sending: 'Sending...',
  sendInquiry: 'Send Inquiry',
  orDirect: 'or reach us directly',
  received: 'Inquiry Received',
  receivedBody: "We've logged your request and opened WhatsApp for immediate contact. We'll follow up within the hour.",
  receivedBodyNoWa: "We've logged your request. We'll follow up within the hour.",
  sendAnother: 'Submit another inquiry',
  waGreeting: (company: string) => `Hello ${company}! I'd like to make a concierge inquiry.`,
  waName: 'Name',
  waEmail: 'Email',
  waPhone: 'Phone',
  waService: 'Service',
  waVehicle: 'Vehicle of interest',
  waMessage: 'Message',
}

export type HomeDict = typeof EN

const ES: HomeDict = {
  taglineFallback: 'Autos premium, reserva directa.',
  descriptionFallback: (n: number, company: string) =>
    `${n} ${n === 1 ? 'vehículo disponible' : 'vehículos disponibles'} en ${company}. Sin costos ocultos: reserva directo.`,
  browseFleet: 'Ver flota',
  contactUs: 'Contáctanos',
  statVehicles: 'Vehículos',
  statSupport: 'Soporte',
  statPickupSpots: 'Puntos de retiro',
  statFreeValue: 'Gratis',
  statFreeLabel: 'Retiro',
  statInstantValue: 'Online',
  statInstantLabel: 'Reserva',

  howEyebrow: 'Cómo funciona',
  howTitle1: 'De elegir',
  howTitle2: 'a las llaves en mano.',
  howIntro: (company: string) => `Alquilar con ${company} es fácil. Así funciona.`,

  expEyebrow: 'La experiencia',
  expTitle1: 'Más que un',
  expTitle2: 'alquiler común.',
  expIntro: (company: string) =>
    `${company} cambia lo que significa alquilar un auto. Cuidamos cada detalle, desde el primer mensaje hasta el último kilómetro.`,
  statVehiclesAvailable: 'Vehículos disponibles',
  statStartingPerDay: 'Desde / día',
  statConcierge: 'Atención personal',
  statVerified: 'Flota verificada',
  rateEyebrow: 'Comparación de precios',
  rateTitle: 'Reservar directo sale más barato.',
  bestValue: 'Mejor precio',
  directBooking: 'Reserva directa',
  perDay: '/día',
  noPlatformFees: 'Sin comisiones de plataforma',
  turoPlatform: 'En Turo',
  turoFee: '~28% de cargo por servicio',
  youSave: 'Ahorras',
  directAdvantage: 'Por reservar directo',
  rateFootnote: '* El cargo por servicio de Turo va del 10% al 28% según el valor del viaje. La comparación usa el precio diario más bajo.',
  pickupEyebrow: 'Retiro y entrega',
  pickupTitle: 'Vamos a donde estés.',
  free: 'Gratis',
  deliveryWhere: 'Tu casa, hotel u oficina',
  viewOnMaps: 'Ver en Google Maps',

  conEyebrow: 'Contacto',
  conTitle1: 'Armemos',
  conTitle2: 'tu experiencia.',
  conIntro: 'Ya sea una ocasión especial, una flota para tu empresa o dejar tu auto en consignación, nuestro equipo te responde en menos de una hora.',
  conFast: 'Respuesta en menos de 1 hora',
  conPrivate: 'Tus datos son privados',
  conTailored: 'A la medida de lo que necesitas',
  fullName: 'Nombre completo *',
  namePlaceholder: 'Tu nombre',
  phone: 'Teléfono',
  email: 'Email *',
  emailPlaceholder: 'tu@ejemplo.com',
  serviceType: 'Tipo de servicio',
  services: {
    '': 'Elige un servicio...',
    'Daily Rental': 'Alquiler por día',
    'Weekend Getaway': 'Escapada de fin de semana',
    'Corporate / Event': 'Empresa / evento',
    'Photoshoot / Film': 'Sesión de fotos / filmación',
    'Long-Term Rental': 'Alquiler largo',
    Consignment: 'Dejar mi auto en consignación',
    Other: 'Otra consulta',
  },
  vehicleOfInterest: 'Vehículo que te interesa',
  anyVehicle: 'Cualquiera / aún no sé',
  message: 'Mensaje',
  messagePlaceholder: 'Cuéntanos de la ocasión, las fechas o lo que debamos saber...',
  sendError: 'Algo salió mal. Prueba de nuevo.',
  sending: 'Enviando...',
  sendInquiry: 'Enviar consulta',
  orDirect: 'o escríbenos directo',
  received: 'Consulta recibida',
  receivedBody: 'Guardamos tu consulta y abrimos WhatsApp para que nos escribas ya. Te respondemos en menos de una hora.',
  receivedBodyNoWa: 'Guardamos tu consulta. Te respondemos en menos de una hora.',
  sendAnother: 'Enviar otra consulta',
  waGreeting: (company: string) => `¡Hola ${company}! Quiero hacer una consulta.`,
  waName: 'Nombre',
  waEmail: 'Email',
  waPhone: 'Teléfono',
  waService: 'Servicio',
  waVehicle: 'Vehículo de interés',
  waMessage: 'Mensaje',
}

export function homeDict(lang: SiteLang): HomeDict {
  return lang === 'es' ? ES : EN
}

// ── Stock template copy (lib/constants), translated ─────────────────────────
// Keyed by the English title; used only when the body is also the stock text,
// so anything the company rewrote stays exactly as they wrote it.

type Copy = { title: string; body: string; esTitle: string; esBody: string }

const STEP_COPY: Copy[] = [
  { title: 'Choose Your Vehicle', body: 'Browse our curated fleet and select the vehicle that fits your occasion — from weekend escapes to business travel.', esTitle: 'Elige tu vehículo', esBody: 'Recorre nuestra flota y elige el vehículo para tu ocasión, desde una escapada de fin de semana hasta un viaje de trabajo.' },
  { title: 'Book Online', body: 'Submit your dates in a few clicks. We confirm your reservation quickly and send you everything you need.', esTitle: 'Reserva en línea', esBody: 'Elige tus fechas en pocos clics. Confirmamos tu reserva rápido y te enviamos todo lo que necesitas.' },
  { title: 'Pick Up & Go', body: 'Meet us at the pickup point or request delivery. Your vehicle is clean, fueled, and ready when you are.', esTitle: 'Retira y sal', esBody: 'Encuéntranos en el punto de retiro o pide la entrega. Tu vehículo está limpio, con tanque lleno y listo cuando tú lo estés.' },
  { title: 'Tell Us Your Needs', body: 'Share your dates, destination, and preferences. Our team curates the perfect vehicle for your trip.', esTitle: 'Cuéntanos qué necesitas', esBody: 'Comparte tus fechas, tu destino y tus preferencias. Nuestro equipo elige el vehículo ideal para tu viaje.' },
  { title: 'We Handle Everything', body: 'From insurance paperwork to custom add-ons — we take care of every detail so you can focus on the journey.', esTitle: 'Nos ocupamos de todo', esBody: 'Desde el papeleo del seguro hasta los extras, nos ocupamos de cada detalle para que solo pienses en el viaje.' },
  { title: 'Enjoy the Drive', body: 'Your vehicle is delivered immaculate and ready. 24/7 support is always just a message away.', esTitle: 'Disfruta el camino', esBody: 'Te entregamos el vehículo impecable y listo. Tienes soporte las 24 horas, a un mensaje de distancia.' },
  { title: 'Request a Quote', body: 'Tell us your event, headcount, and schedule. We design a fleet solution tailored to your business.', esTitle: 'Pide una cotización', esBody: 'Cuéntanos del evento, cuántas personas son y el horario. Armamos una flota a la medida de tu empresa.' },
  { title: 'Confirm & Sign', body: 'Review your agreement online and sign in seconds. No paperwork, no back-and-forth.', esTitle: 'Confirma y firma', esBody: 'Revisa el contrato en línea y fírmalo en segundos. Sin papeles ni idas y vueltas.' },
  { title: 'Fleet on Demand', body: 'Vehicles arrive on time, every time. Trusted by corporate teams and event coordinators.', esTitle: 'Flota cuando la necesites', esBody: 'Los vehículos llegan a tiempo, siempre. Equipos de empresas y organizadores de eventos confían en nosotros.' },
  { title: 'Pick Your Car', body: 'Browse the fleet and reserve the vehicle you want in a few clicks — no back-and-forth, no phone calls.', esTitle: 'Elige tu auto', esBody: 'Recorre la flota y reserva el vehículo que quieres en pocos clics, sin idas y vueltas ni llamadas.' },
  { title: 'Sign & Pay', body: 'Review the rental agreement online, sign digitally, and handle the deposit before you arrive.', esTitle: 'Firma y paga', esBody: 'Revisa el contrato de alquiler en línea, fírmalo digitalmente y deja listo el depósito antes de llegar.' },
  { title: 'Pick Up at Our Office', body: 'Swing by our location at the agreed time. Quick walk-around, keys in hand, and you are on your way.', esTitle: 'Retira en nuestra oficina', esBody: 'Pasa por nuestro local a la hora acordada. Una revisión rápida del auto, las llaves en mano y listo.' },
]

const PILLAR_COPY: Copy[] = [
  { title: 'White-Glove Delivery', body: 'Your vehicle arrives spotless, fueled, and ready. No rental counters, no hidden queues — just a seamless handoff at your location.', esTitle: 'Entrega impecable', esBody: 'Tu vehículo llega limpio, con tanque lleno y listo. Sin mostradores ni filas: te lo entregamos donde estés.' },
  { title: 'Any Occasion', body: 'Weekend escapes, corporate events, photoshoots, or simply elevating a Tuesday — our fleet adapts to every moment.', esTitle: 'Para cada ocasión', esBody: 'Escapadas de fin de semana, eventos de empresa, sesiones de fotos o un martes cualquiera: nuestra flota se adapta a cada momento.' },
  { title: 'Transparent Pricing', body: 'What you see is what you pay. No platform markups, no last-minute surprise fees — direct pricing saves you up to 25%.', esTitle: 'Precios claros', esBody: 'Lo que ves es lo que pagas. Sin recargos de plataformas ni cargos sorpresa: reservar directo te ahorra hasta un 25%.' },
  { title: 'Curated Selection', body: 'Every vehicle in our fleet is chosen for its presence, performance, and condition. We don\'t do ordinary.', esTitle: 'Selección cuidada', esBody: 'Cada vehículo de nuestra flota se elige por su presencia, su rendimiento y su estado. Lo común no es lo nuestro.' },
]

const norm = (s: string) => s.replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim()

function translate<T extends { title: string; body: string }>(item: T, lang: SiteLang, table: Copy[]): T {
  if (lang !== 'es') return item
  const hit = table.find((c) => c.title === norm(item.title) && norm(c.body) === norm(item.body))
  return hit ? { ...item, title: hit.esTitle, body: hit.esBody } : item
}

export function localizeStep(step: HowItWorksStep, lang: SiteLang): HowItWorksStep {
  return translate(step, lang, STEP_COPY)
}

export function localizePillar(pillar: ExperiencePillar, lang: SiteLang): ExperiencePillar {
  return translate(pillar, lang, PILLAR_COPY)
}

/** The stock name of the "deliver to the renter" option, translated when unchanged. */
export function localizeLocationLabel(label: string, deliveryToCustomer: boolean | undefined, lang: SiteLang): string {
  if (lang === 'es' && deliveryToCustomer && norm(label) === 'Delivery to your address') return 'Entrega en tu dirección'
  return label
}
