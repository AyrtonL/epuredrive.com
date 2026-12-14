// lib/email/templates/rentals.ts
import { compactLayout, escapeFields, tenantCompactLayout, type TenantBrand } from './_layout'
import {
  emailLang,
  emailLocation,
  emailLongDate,
  emailShownDate,
  emailToday,
  type EmailLang,
} from '../lang'

const APP_URL = 'https://epuredrive.com'

export type { TenantBrand }

// ─── Operator-facing (internal notifications) ──────────────────────────────

export function newBookingEmail(params: {
  customerName: string
  carName: string
  pickupDate: string
  returnDate: string
  totalAmount: number | null
  tenantName: string
}): { subject: string; html: string } {
  return {
    subject: `New Booking: ${params.customerName} — ${params.carName}`,
    html: compactLayout({
      subheadline: params.tenantName,
      headline: 'New booking received.',
      body: `A new reservation has been created.`,
      details: [
        { label: 'Customer', value: params.customerName },
        { label: 'Vehicle', value: params.carName },
        { label: 'Pickup', value: params.pickupDate },
        { label: 'Return', value: params.returnDate },
        ...(params.totalAmount != null
          ? [{ label: 'Total', value: `$${params.totalAmount.toLocaleString()}` }]
          : []),
      ],
      cta: { label: 'View Booking', href: `${APP_URL}/dashboard/bookings` },
    }),
  }
}

export function bookingCancelledEmail(params: {
  customerName: string
  carName: string
  pickupDate: string
  tenantName: string
}): { subject: string; html: string } {
  return {
    subject: `Booking Cancelled: ${params.customerName} — ${params.carName}`,
    html: compactLayout({
      subheadline: params.tenantName,
      headline: 'Booking cancelled.',
      details: [
        { label: 'Customer', value: params.customerName },
        { label: 'Vehicle', value: params.carName },
        { label: 'Pickup Was', value: params.pickupDate },
      ],
      cta: { label: 'View Bookings', href: `${APP_URL}/dashboard/bookings` },
    }),
  }
}

export function agreementSignedOperatorEmail(params: {
  customerName: string
  tenantName: string
  carName: string
  pickupDate: string
  returnDate: string
  reservationId: string
  bookingCode?: string
}): { subject: string; html: string } {
  const fmt = (d: string) =>
    d ? new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '—'
  return {
    subject: `Agreement Signed: ${params.customerName} — ${params.carName}`,
    html: compactLayout({
      subheadline: params.tenantName,
      headline: 'Agreement signed.',
      body: `<strong>${params.customerName}</strong> has signed the rental agreement for <strong>${params.carName}</strong>.`,
      details: [
        { label: 'Customer', value: params.customerName },
        { label: 'Vehicle', value: params.carName },
        { label: 'Pickup', value: fmt(params.pickupDate) },
        { label: 'Return', value: fmt(params.returnDate) },
        { label: 'Signed At', value: new Date().toLocaleString('en-US') },
      ],
      cta: { label: 'View in Dashboard', href: `${APP_URL}/dashboard/bookings` },
    }),
  }
}

export function newInquiryEmail(params: {
  customerName: string
  customerEmail: string
  carName: string
  message: string
  tenantName: string
}): { subject: string; html: string } {
  const e = escapeFields(params)
  return {
    subject: `New Inquiry: ${params.customerName} — ${params.carName}`,
    html: compactLayout({
      subheadline: e.tenantName,
      headline: 'New customer inquiry.',
      body: `Someone is interested in renting from ${e.tenantName}.`,
      details: [
        { label: 'Name', value: e.customerName },
        { label: 'Email', value: e.customerEmail },
        { label: 'Vehicle', value: e.carName },
      ],
      ...(e.message
        ? {
            note: `Message: "${e.message}"`,
          }
        : {}),
      cta: { label: 'Reply to Customer', href: `mailto:${e.customerEmail}` },
    }),
  }
}

// ─── Customer-facing ────────────────────────────────────────────────────────

export function agreementRequestEmail(params: {
  customerName: string
  brand: TenantBrand
  carName: string
  pickupDate: string
  returnDate: string
  agreementUrl: string
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  return {
    subject: es
      ? `Firma tu contrato de alquiler — ${params.brand.name}`
      : `Please Sign Your Rental Agreement — ${params.brand.name}`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      subheadline: es ? 'Siguiente paso' : 'Next Step',
      headline: es ? 'Firma tu contrato de alquiler.' : 'Sign your rental agreement.',
      body: es
        ? `Hola ${params.customerName}, tu alquiler está casi confirmado. Revisa y firma el contrato para completar tu reserva con <strong>${params.brand.name}</strong>.`
        : `Hi ${params.customerName}, your rental is almost confirmed. Please review and sign the agreement to complete your booking with <strong>${params.brand.name}</strong>.`,
      details: [
        { label: es ? 'Vehículo' : 'Vehicle', value: params.carName },
        { label: es ? 'Recogida' : 'Pickup', value: emailLongDate(params.pickupDate, lang) },
        { label: es ? 'Devolución' : 'Return', value: emailLongDate(params.returnDate, lang) },
      ],
      cta: { label: es ? 'Firmar contrato' : 'Sign Agreement', href: params.agreementUrl },
      note: `${es ? 'O copia este enlace' : 'Or copy this link'}: ${params.agreementUrl}`,
    }),
  }
}

function escapeEmailText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function identityVerificationRequestEmail(params: {
  customerName: string
  brand: TenantBrand
  carName: string
  pickupDate: string
  verifyUrl: string
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  const brandName = escapeEmailText(params.brand.name)
  const name = escapeEmailText(params.customerName)
  return {
    subject: es
      ? `Verifica tu licencia de conducir — ${params.brand.name}`
      : `Verify your driver's license — ${params.brand.name}`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      subheadline: es ? 'Antes de la recogida' : 'Before Pickup',
      headline: es ? 'Verifica tu licencia de conducir.' : "Verify your driver's license.",
      body: es
        ? `Hola ${name}, <strong>${brandName}</strong> pide a cada cliente verificar su identidad antes de la recogida. Toma unos dos minutos: una foto de tu licencia de conducir y una selfie rápida, con la seguridad de Stripe.`
        : `Hi ${name}, <strong>${brandName}</strong> asks every renter to verify their identity before pickup. It takes about two minutes: a photo of your driver's license and a quick selfie, handled securely by Stripe.`,
      details: [
        { label: es ? 'Vehículo' : 'Vehicle', value: escapeEmailText(params.carName) },
        { label: es ? 'Recogida' : 'Pickup', value: emailLongDate(params.pickupDate, lang) },
      ],
      cta: { label: es ? 'Verificar mi identidad' : 'Verify My Identity', href: params.verifyUrl },
      note: `${es ? 'O copia este enlace' : 'Or copy this link'}: ${params.verifyUrl}`,
    }),
  }
}

export function insuranceRequestEmail(params: {
  customerName: string
  brand: TenantBrand
  carName: string
  pickupDate: string
  insuranceUrl: string
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  const brandName = escapeEmailText(params.brand.name)
  const name = escapeEmailText(params.customerName)
  return {
    subject: es
      ? `Agrega tu seguro de auto — ${params.brand.name}`
      : `Add your car insurance — ${params.brand.name}`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      subheadline: es ? 'Antes de la recogida' : 'Before Pickup',
      headline: es ? 'Agrega tu seguro de auto.' : 'Add your car insurance.',
      body: es
        ? `Hola ${name}, <strong>${brandName}</strong> necesita tu propio seguro de auto antes de la recogida. Toma un minuto: tu aseguradora, número de póliza, fecha de vencimiento y una foto de tu tarjeta de seguro.`
        : `Hi ${name}, <strong>${brandName}</strong> needs your own auto insurance before pickup. It takes a minute: your insurance company, policy number, expiration date and a photo of your insurance card.`,
      details: [
        { label: es ? 'Vehículo' : 'Vehicle', value: escapeEmailText(params.carName) },
        { label: es ? 'Recogida' : 'Pickup', value: emailLongDate(params.pickupDate, lang) },
      ],
      cta: { label: es ? 'Agregar mi seguro' : 'Add My Insurance', href: params.insuranceUrl },
      note: `${es ? 'O copia este enlace' : 'Or copy this link'}: ${params.insuranceUrl}`,
    }),
  }
}

export function ownerPortalEmail(params: {
  ownerName: string
  brand: TenantBrand
  portalUrl: string
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  const brandName = escapeEmailText(params.brand.name)
  const name = escapeEmailText(params.ownerName)
  return {
    subject: es
      ? `Tu estado de cuenta de dueño — ${params.brand.name}`
      : `Your owner statement — ${params.brand.name}`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      subheadline: es ? 'Portal del dueño' : 'Owner Portal',
      headline: es ? 'Mira lo que generan tus autos.' : 'See what your cars earn.',
      body: es
        ? `Hola ${name}, <strong>${brandName}</strong> te comparte un enlace privado con tus autos, los viajes terminados, los gastos y tu parte de cada mes. Se actualiza solo, así que puedes guardarlo y volver cuando quieras. No lo compartas: cualquiera con el enlace puede verlo.`
        : `Hi ${name}, <strong>${brandName}</strong> is sharing a private link with your cars, completed trips, expenses and your share each month. It stays up to date, so you can bookmark it and come back anytime. Please don't share it: anyone with the link can view it.`,
      cta: { label: es ? 'Ver mi estado de cuenta' : 'View My Statement', href: params.portalUrl },
      note: `${es ? 'O copia este enlace' : 'Or copy this link'}: ${params.portalUrl}`,
    }),
  }
}

export function agreementSignedCustomerEmail(params: {
  customerName: string
  brand: TenantBrand
  carName: string
  pickupDate: string
  returnDate: string
  agreementUrl?: string
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  return {
    subject: es
      ? `Tu contrato de alquiler está firmado — ${params.brand.name}`
      : `Your Rental Agreement is Signed — ${params.brand.name}`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      headline: es ? 'Contrato firmado.' : 'Agreement signed.',
      body: es
        ? `Hola ${params.customerName}, tu contrato de alquiler con <strong>${params.brand.name}</strong> está firmado. Guarda este email: puedes ver o descargar tu copia firmada cuando quieras con el botón de abajo.`
        : `Hi ${params.customerName}, your rental agreement with <strong>${params.brand.name}</strong> has been signed. Please keep this email for your records — you can view or download your signed copy anytime using the button below.`,
      details: [
        { label: es ? 'Vehículo' : 'Vehicle', value: params.carName },
        { label: es ? 'Recogida' : 'Pickup', value: emailLongDate(params.pickupDate, lang) },
        { label: es ? 'Devolución' : 'Return', value: emailLongDate(params.returnDate, lang) },
        { label: es ? 'Firmado' : 'Signed', value: emailToday(lang) },
      ],
      ...(params.agreementUrl
        ? { cta: { label: es ? 'Ver tu contrato firmado' : 'View Your Signed Agreement', href: params.agreementUrl } }
        : {}),
      note: es
        ? `Si tienes preguntas sobre tu alquiler, contacta directamente a ${params.brand.name}.`
        : `If you have questions about your rental, please contact ${params.brand.name} directly.`,
    }),
  }
}

export function agreementClosedOutCustomerEmail(params: {
  customerName: string
  brand: TenantBrand
  carName: string
  totalAmount: number | null
  signedBy: string
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  return {
    subject: es
      ? `Tu contrato de alquiler está cerrado — ${params.brand.name}`
      : `Your Rental Agreement is Finalized — ${params.brand.name}`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      headline: es ? 'Alquiler cerrado.' : 'Rental closed out.',
      body: es
        ? `Hola ${params.customerName}, tu contrato de alquiler con <strong>${params.brand.name}</strong> quedó cerrado y firmado también por la empresa. Esta es tu confirmación final.`
        : `Hi ${params.customerName}, your rental agreement with <strong>${params.brand.name}</strong> has been finalized and countersigned by the operator. This is your final confirmation.`,
      details: [
        { label: es ? 'Vehículo' : 'Vehicle', value: params.carName },
        ...(params.totalAmount != null
          ? [{ label: es ? 'Monto final' : 'Final Amount', value: `$${params.totalAmount.toLocaleString()}` }]
          : []),
        { label: es ? 'Cerrado por' : 'Closed by', value: params.signedBy },
        { label: es ? 'Fecha' : 'Date', value: emailToday(lang) },
      ],
      note: es
        ? `Esta es la versión final de tu contrato de alquiler. Si tienes preguntas, contacta directamente a ${params.brand.name}.`
        : `This is the final version of your rental agreement. If you have questions, please contact ${params.brand.name} directly.`,
    }),
  }
}

export function bookingConfirmedCustomerEmail(params: {
  customerName: string
  brand: TenantBrand
  carName: string
  pickupDate: string
  returnDate: string
  pickupLocation: string
  pickupTime?: string
  returnTime?: string
  reservationId: string
  bookingCode?: string
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  const contactLine = [params.brand.phone, params.brand.email].filter(Boolean).join(' · ')
  return {
    subject: es
      ? `Tu reserva está confirmada — ${params.brand.name}`
      : `Your booking is confirmed — ${params.brand.name}`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      headline: es ? 'Reserva confirmada.' : 'Booking confirmed.',
      body: es
        ? `Hola ${params.customerName}, tu reserva con <strong>${params.brand.name}</strong> está confirmada. ¡Nos vemos pronto!`
        : `Hi ${params.customerName}, your reservation with <strong>${params.brand.name}</strong> is confirmed. See you soon!`,
      details: [
        { label: es ? 'N.º de reserva' : 'Ref #', value: params.bookingCode || `#${params.reservationId}` },
        { label: es ? 'Vehículo' : 'Vehicle', value: params.carName },
        { label: es ? 'Recogida' : 'Pickup', value: emailShownDate(params.pickupDate, lang) },
        ...(params.pickupTime ? [{ label: es ? 'Hora de recogida' : 'Pickup Time', value: params.pickupTime }] : []),
        { label: es ? 'Devolución' : 'Return', value: emailShownDate(params.returnDate, lang) },
        ...(params.returnTime ? [{ label: es ? 'Hora de devolución' : 'Return Time', value: params.returnTime }] : []),
        {
          label: es ? 'Lugar' : 'Location',
          value: emailLocation(params.pickupLocation || 'To be confirmed', lang),
        },
      ],
      note: contactLine
        ? es
          ? `¿Preguntas? Contacta a ${params.brand.name}: ${contactLine}`
          : `Questions? Contact ${params.brand.name}: ${contactLine}`
        : undefined,
    }),
  }
}

export function bookingConfirmedEmail(params: {
  customerName: string
  carName: string
  pickupDate: string
  returnDate: string
  pickupLocation: string
  pickupTime?: string
  returnTime?: string
  bookingCode?: string
  tenantName: string
}): { subject: string; html: string } {
  return {
    subject: `Booking Confirmed: ${params.customerName} — ${params.carName}`,
    html: compactLayout({
      subheadline: params.tenantName,
      headline: 'Booking confirmed.',
      body: `${params.customerName}'s reservation has been confirmed.`,
      details: [
        { label: 'Customer', value: params.customerName },
        { label: 'Vehicle', value: params.carName },
        { label: 'Pickup', value: params.pickupDate },
        ...(params.pickupTime ? [{ label: 'Pickup Time', value: params.pickupTime }] : []),
        { label: 'Pickup Location', value: params.pickupLocation || 'To be confirmed' },
        { label: 'Return', value: params.returnDate },
        ...(params.returnTime ? [{ label: 'Return Time', value: params.returnTime }] : []),
        ...(params.bookingCode ? [{ label: 'Ref #', value: params.bookingCode }] : []),
      ],
      cta: { label: 'View Booking', href: `${APP_URL}/dashboard/bookings` },
    }),
  }
}

export function bookingCancelledCustomerEmail(params: {
  customerName: string
  brand: TenantBrand
  carName: string
  pickupDate: string
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  const contactLine = [params.brand.phone, params.brand.email].filter(Boolean).join(' · ')
  const pickup = emailShownDate(params.pickupDate, lang)
  return {
    subject: es
      ? `Tu reserva fue cancelada — ${params.brand.name}`
      : `Your booking has been cancelled — ${params.brand.name}`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      headline: es ? 'Reserva cancelada.' : 'Booking cancelled.',
      body: es
        ? `Hola ${params.customerName}, tu reserva con <strong>${params.brand.name}</strong> del <strong>${params.carName}</strong> para el ${pickup} fue cancelada.`
        : `Hi ${params.customerName}, your reservation with <strong>${params.brand.name}</strong> for the <strong>${params.carName}</strong> on ${pickup} has been cancelled.`,
      note: contactLine
        ? es
          ? `Si tienes preguntas, escríbenos: ${contactLine}`
          : `Please reach out if you have questions: ${contactLine}`
        : es
          ? 'Si tienes preguntas, escríbenos.'
          : 'Please reach out if you have questions.',
    }),
  }
}

export function bookingRejectedCustomerEmail(params: {
  customerName: string
  brand: TenantBrand
  carName: string
  tenantSlug: string
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  return {
    subject: es
      ? `Tu solicitud de reserva — ${params.brand.name}`
      : `Your booking request — ${params.brand.name}`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      headline: es ? 'No podemos atender tu solicitud.' : 'Unable to accommodate.',
      body: es
        ? `Hola ${params.customerName}, lamentablemente <strong>${params.brand.name}</strong> no puede atender tu solicitud del <strong>${params.carName}</strong> en este momento. Disculpa las molestias.`
        : `Hi ${params.customerName}, unfortunately <strong>${params.brand.name}</strong> is unable to accommodate your request for the <strong>${params.carName}</strong> at this time. We apologize for any inconvenience.`,
      cta: {
        label: es ? 'Ver vehículos disponibles' : 'Browse Available Vehicles',
        href: `https://${params.tenantSlug}.epuredrive.com`,
      },
    }),
  }
}

export function reviewRequestCustomerEmail(params: {
  customerName: string
  brand: TenantBrand
  carName: string
  tenantSlug: string
  reviewUrl?: string
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  const href = params.reviewUrl || `https://${params.tenantSlug}.epuredrive.com`
  return {
    subject: es
      ? `¿Qué tal tu alquiler con ${params.brand.name}?`
      : `How was your rental with ${params.brand.name}?`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      headline: es ? '¿Qué tal tu viaje?' : 'How was your trip?',
      body: es
        ? `Hola ${params.customerName}, esperamos que hayas disfrutado el <strong>${params.carName}</strong>. Tu opinión ayuda a <strong>${params.brand.name}</strong> y a los próximos clientes. Solo toma un minuto.`
        : `Hi ${params.customerName}, we hope you enjoyed the <strong>${params.carName}</strong>. Your feedback helps <strong>${params.brand.name}</strong> and future renters. It only takes a minute.`,
      cta: { label: es ? 'Dejar una reseña' : 'Leave a Review', href },
      note: es
        ? `Gracias por elegir ${params.brand.name}. Esperamos verte de nuevo pronto.`
        : `Thanks for choosing ${params.brand.name} — we hope to see you again soon.`,
    }),
  }
}

export function returnReminderCustomerEmail(params: {
  customerName: string
  brand: TenantBrand
  carName: string
  returnDate: string
  returnTime?: string | null
  returnLocation?: string | null
  bookingCode?: string | null
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  const contactLine = [params.brand.phone, params.brand.email].filter(Boolean).join(' · ')
  return {
    subject: es
      ? `Recordatorio: devolución del vehículo mañana — ${params.brand.name}`
      : `Reminder: vehicle return tomorrow — ${params.brand.name}`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      subheadline: es ? 'Recordatorio' : 'Friendly reminder',
      headline: es ? 'Tu alquiler termina mañana.' : 'Your rental ends tomorrow.',
      body: es
        ? `Hola ${params.customerName}, te recordamos que la devolución de tu <strong>${params.carName}</strong> con <strong>${params.brand.name}</strong> está programada para mañana.`
        : `Hi ${params.customerName}, just a heads-up that your <strong>${params.carName}</strong> rental with <strong>${params.brand.name}</strong> is scheduled to be returned tomorrow.`,
      details: [
        ...(params.bookingCode ? [{ label: es ? 'N.º de reserva' : 'Ref #', value: params.bookingCode }] : []),
        { label: es ? 'Vehículo' : 'Vehicle', value: params.carName },
        { label: es ? 'Fecha de devolución' : 'Return Date', value: emailLongDate(params.returnDate, lang) },
        ...(params.returnTime ? [{ label: es ? 'Hora' : 'Time', value: params.returnTime }] : []),
        ...(params.returnLocation
          ? [{ label: es ? 'Lugar' : 'Location', value: emailLocation(params.returnLocation, lang) }]
          : []),
      ],
      note: contactLine
        ? es
          ? `¿Necesitas extender o tienes preguntas? Contacta a ${params.brand.name}: ${contactLine}`
          : `Need an extension or have questions? Contact ${params.brand.name}: ${contactLine}`
        : es
          ? `¿Necesitas extender? Escribe a ${params.brand.name} cuanto antes.`
          : `Need an extension? Reach out to ${params.brand.name} as soon as possible.`,
    }),
  }
}

export function pickupReminderCustomerEmail(params: {
  customerName: string
  brand: TenantBrand
  carName: string
  pickupDate: string
  pickupTime?: string | null
  pickupLocation?: string | null
  bookingCode?: string | null
  lang?: EmailLang
}): { subject: string; html: string } {
  const lang = emailLang(params.lang)
  const es = lang === 'es'
  const contactLine = [params.brand.phone, params.brand.email].filter(Boolean).join(' · ')
  return {
    subject: es
      ? `Recordatorio: recoges tu vehículo mañana — ${params.brand.name}`
      : `Reminder: your pickup is tomorrow — ${params.brand.name}`,
    html: tenantCompactLayout({
      brand: params.brand,
      lang,
      subheadline: es ? 'Recordatorio' : 'Friendly reminder',
      headline: es ? 'Tu alquiler empieza mañana.' : 'Your rental starts tomorrow.',
      body: es
        ? `Hola ${params.customerName}, te recordamos que mañana recoges tu <strong>${params.carName}</strong> con <strong>${params.brand.name}</strong>. Trae tu licencia de conducir y la tarjeta que usaste para reservar.`
        : `Hi ${params.customerName}, just a heads-up that you pick up your <strong>${params.carName}</strong> from <strong>${params.brand.name}</strong> tomorrow. Please bring your driver's license and the card you booked with.`,
      details: [
        ...(params.bookingCode ? [{ label: es ? 'N.º de reserva' : 'Ref #', value: params.bookingCode }] : []),
        { label: es ? 'Vehículo' : 'Vehicle', value: params.carName },
        { label: es ? 'Fecha de recogida' : 'Pickup Date', value: emailLongDate(params.pickupDate, lang) },
        ...(params.pickupTime ? [{ label: es ? 'Hora' : 'Time', value: params.pickupTime }] : []),
        ...(params.pickupLocation
          ? [{ label: es ? 'Lugar' : 'Location', value: emailLocation(params.pickupLocation, lang) }]
          : []),
      ],
      note: contactLine
        ? es
          ? `¿Necesitas cambiar la hora o tienes preguntas? Contacta a ${params.brand.name}: ${contactLine}`
          : `Need to change the time or have questions? Contact ${params.brand.name}: ${contactLine}`
        : es
          ? `¿Necesitas cambiar algo? Escribe a ${params.brand.name} cuanto antes.`
          : `Need to change something? Reach out to ${params.brand.name} as soon as possible.`,
    }),
  }
}

export function returnOverdueOperatorEmail(params: {
  tenantName: string
  rentals: Array<{
    customerName: string
    carName: string
    returnDate: string
    daysLate: number
    bookingCode?: string | null
    customerPhone?: string | null
    customerEmail?: string | null
  }>
}): { subject: string; html: string } {
  const fmt = (d: string) =>
    d ? new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : '—'

  const rows = params.rentals
    .map(
      (r) => `<tr>
    <td style="padding:10px 0;border-bottom:1px solid #f5f5f5;font-size:13px;font-weight:600;color:#000;
               font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">${r.customerName}${r.bookingCode ? ` · <span style="color:#888;font-weight:500;">${r.bookingCode}</span>` : ''}</td>
    <td style="padding:10px 0;border-bottom:1px solid #f5f5f5;font-size:12px;color:#555;
               font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">${r.carName}</td>
    <td align="right" style="padding:10px 0;border-bottom:1px solid #f5f5f5;font-size:12px;font-weight:700;color:#cc0000;
               font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
      ${r.daysLate} day${r.daysLate === 1 ? '' : 's'} late · was ${fmt(r.returnDate)}
    </td>
  </tr>`
    )
    .join('')

  return {
    subject: `Overdue rentals — ${params.rentals.length} vehicle(s) — ${params.tenantName}`,
    html: compactLayout({
      subheadline: 'Return overdue',
      headline: `${params.rentals.length} rental${params.rentals.length !== 1 ? 's are' : ' is'} past return date.`,
      body: `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-top:8px;">
        <tr>
          <th align="left" style="padding:0 0 8px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.2em;color:#bbb;font-family:-apple-system,sans-serif;">Customer</th>
          <th align="left" style="padding:0 0 8px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.2em;color:#bbb;font-family:-apple-system,sans-serif;">Vehicle</th>
          <th align="right" style="padding:0 0 8px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.2em;color:#bbb;font-family:-apple-system,sans-serif;">Status</th>
        </tr>
        ${rows}
      </table>`,
      cta: { label: 'Open bookings', href: `${APP_URL}/dashboard/bookings` },
    }),
  }
}

export function maintenanceDueEmail(params: {
  tenantName: string
  vehicles: Array<{
    name: string
    serviceType: string
    dueDate: string
    isOverdue: boolean
  }>
}): { subject: string; html: string } {
  const overdueCount = params.vehicles.filter(v => v.isOverdue).length
  const subjectLine =
    overdueCount > 0
      ? `Maintenance overdue — ${overdueCount} vehicle(s) — ${params.tenantName}`
      : `Maintenance due — ${params.vehicles.length} vehicle(s) — ${params.tenantName}`

  const vehicleRows = params.vehicles
    .map(
      v => `<tr>
    <td style="padding:10px 0;border-bottom:1px solid #f5f5f5;font-size:13px;font-weight:600;color:#000;
               font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">${v.name}</td>
    <td style="padding:10px 0;border-bottom:1px solid #f5f5f5;font-size:12px;color:#555;
               font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">${v.serviceType}</td>
    <td align="right"
        style="padding:10px 0;border-bottom:1px solid #f5f5f5;font-size:12px;font-weight:700;
               color:${v.isOverdue ? '#cc0000' : '#e67e00'};
               font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
      ${v.isOverdue ? 'OVERDUE' : 'Due'} ${v.dueDate}
    </td>
  </tr>`
    )
    .join('')

  return {
    subject: subjectLine,
    html: compactLayout({
      subheadline: 'Maintenance Alert',
      headline: `${params.vehicles.length} vehicle${params.vehicles.length !== 1 ? 's' : ''} require attention.`,
      body: `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-top:8px;">
        <tr>
          <th align="left" style="padding:0 0 8px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.2em;color:#bbb;font-family:-apple-system,sans-serif;">Vehicle</th>
          <th align="left" style="padding:0 0 8px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.2em;color:#bbb;font-family:-apple-system,sans-serif;">Service</th>
          <th align="right" style="padding:0 0 8px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.2em;color:#bbb;font-family:-apple-system,sans-serif;">Status</th>
        </tr>
        ${vehicleRows}
      </table>`,
      cta: { label: 'View Maintenance', href: 'https://epuredrive.com/dashboard/maintenance' },
    }),
  }
}
