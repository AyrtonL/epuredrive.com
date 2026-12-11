import { emailLang, emailLocation, emailLongDate, emailShownDate } from '../email/lang'
import { bookingConfirmedCustomerEmail, returnReminderCustomerEmail } from '../email/templates/rentals'

const brand = { name: 'Acme Rentals', email: 'hi@acme.test', phone: '305-000-0000' }

describe('email language helpers', () => {
  it('treats anything but es as English', () => {
    expect(emailLang('es')).toBe('es')
    expect(emailLang('en')).toBe('en')
    expect(emailLang(null)).toBe('en')
    expect(emailLang('fr')).toBe('en')
  })

  it('writes dates out in the renter language', () => {
    expect(emailLongDate('2026-12-24', 'en')).toBe('December 24, 2026')
    expect(emailLongDate('2026-12-24', 'es')).toContain('diciembre')
    expect(emailLongDate('', 'es')).toBe('—')
  })

  it('keeps English shown dates exactly as the caller passed them', () => {
    expect(emailShownDate('2026-12-24', 'en')).toBe('2026-12-24')
    expect(emailShownDate('TBD', 'es')).toBe('TBD')
  })

  it('translates only the words the platform adds to a location', () => {
    expect(emailLocation('MIA Airport (Free)', 'es')).toBe('MIA Airport (Gratis)')
    expect(emailLocation('Delivery to your address ($50) — 1 Main St', 'es')).toBe(
      'Entrega en tu dirección ($50) — 1 Main St',
    )
    expect(emailLocation('To be confirmed', 'es')).toBe('Por confirmar')
    expect(emailLocation('MIA Airport (Free)', 'en')).toBe('MIA Airport (Free)')
  })
})

describe('renter emails', () => {
  const booking = {
    customerName: 'Ana',
    brand,
    carName: 'Model 3',
    pickupDate: '2026-12-24',
    returnDate: '2026-12-27',
    pickupLocation: 'MIA Airport (Free)',
    reservationId: 'abc',
    bookingCode: 'EP-123',
  }

  it('stays English when no language is given', () => {
    const { subject, html } = bookingConfirmedCustomerEmail(booking)
    expect(subject).toBe('Your booking is confirmed — Acme Rentals')
    expect(html).toContain('Booking confirmed.')
    expect(html).toContain('MIA Airport (Free)')
    expect(html).toContain('<html lang="en">')
  })

  it('goes out in Spanish for a Spanish booking', () => {
    const { subject, html } = bookingConfirmedCustomerEmail({ ...booking, lang: 'es' })
    expect(subject).toBe('Tu reserva está confirmada — Acme Rentals')
    expect(html).toContain('Reserva confirmada.')
    expect(html).toContain('MIA Airport (Gratis)')
    expect(html).toContain('diciembre')
    expect(html).toContain('<html lang="es">')
    expect(html).toContain('Con la tecnología de')
    expect(html).not.toContain('Booking confirmed')
  })

  it('translates the return reminder', () => {
    const { subject, html } = returnReminderCustomerEmail({
      customerName: 'Ana',
      brand,
      carName: 'Model 3',
      returnDate: '2026-12-27',
      lang: 'es',
    })
    expect(subject).toContain('Recordatorio')
    expect(html).toContain('Tu alquiler termina mañana.')
  })
})
