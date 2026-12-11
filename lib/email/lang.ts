// lib/email/lang.ts
//
// Language of renter-facing emails. The booking site records the language the
// renter booked in (reservations.lang); emails to that renter follow it.
// Anything other than 'es' — including old bookings with no language — is English.

export type EmailLang = 'en' | 'es'

export function emailLang(value: unknown): EmailLang {
  return value === 'es' ? 'es' : 'en'
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * A YYYY-MM-DD date written out ("December 11, 2026" / "11 de diciembre de 2026").
 * Empty → '—'. Anything that isn't an ISO date is returned as given.
 */
export function emailLongDate(d: string | null | undefined, lang: EmailLang): string {
  if (!d) return '—'
  if (!ISO_DATE.test(d)) return d
  return new Date(d + 'T00:00:00').toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

/** Today's date written out, as on a signed agreement. */
export function emailToday(lang: EmailLang): string {
  return new Date().toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

/**
 * A date the caller passes as shown to the renter. English keeps the caller's
 * text exactly; Spanish writes an ISO date out in Spanish.
 */
export function emailShownDate(d: string, lang: EmailLang): string {
  return lang === 'es' && ISO_DATE.test(d) ? emailLongDate(d, lang) : d
}

/**
 * The stored pickup_location text, shown to a Spanish-reading renter. The
 * stored text stays English (the operator reads it and resolveLocationFee
 * parses it); only the fixed words the platform adds are translated here.
 */
export function emailLocation(text: string, lang: EmailLang): string {
  if (lang !== 'es') return text
  if (text === 'To be confirmed') return 'Por confirmar'
  if (text === 'Not specified') return 'Sin especificar'
  return text
    .replace(/^Delivery to your address\b/i, 'Entrega en tu dirección')
    .replace(' (Free)', ' (Gratis)')
}
