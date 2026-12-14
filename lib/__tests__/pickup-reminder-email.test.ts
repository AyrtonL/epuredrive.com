import { pickupReminderCustomerEmail } from '@/lib/email/templates/rentals'

const brand = { name: 'Sunny Cars', logoUrl: null, email: 'hi@sunny.test', phone: '305-555-0100', address: null }

describe('pickupReminderCustomerEmail', () => {
  it('writes an English reminder with the booking details', () => {
    const { subject, html } = pickupReminderCustomerEmail({
      customerName: 'Dana', brand, carName: 'Tesla Model 3', pickupDate: '2026-12-15',
      pickupTime: '10:00 AM', pickupLocation: 'Miami Airport', bookingCode: 'ABC123',
    })
    expect(subject).toBe('Reminder: your pickup is tomorrow — Sunny Cars')
    expect(html).toContain('Tesla Model 3')
    expect(html).toContain('ABC123')
    expect(html).toContain('10:00 AM')
    expect(html).toContain('305-555-0100')
  })

  it('writes a Spanish reminder when the booking is in Spanish', () => {
    const { subject, html } = pickupReminderCustomerEmail({
      customerName: 'Dana', brand, carName: 'Tesla Model 3', pickupDate: '2026-12-15', lang: 'es',
    })
    expect(subject).toContain('recoges tu vehículo mañana')
    expect(html).toContain('Tu alquiler empieza mañana.')
  })
})
