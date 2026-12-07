/** @jest-environment node */
import { renderToStaticMarkup } from 'react-dom/server'
import AgreementDocument, {
  type AgreementReservation,
} from '@/app/(sites)/sites/[slug]/agreement/[token]/AgreementDocument'

const nulls: Record<string, null> = {}

const reservation = {
  ...Object.fromEntries(
    [
      'customer_name', 'customer_email', 'customer_phone', 'customer_dob', 'customer_address', 'customer_zip',
      'extras', 'pickup_date', 'pickup_time', 'return_date', 'return_time', 'pickup_location', 'return_location',
      'total_amount', 'security_deposit', 'surcharge', 'delivery_fee', 'amount_outstanding', 'odometer_out',
      'odometer_in', 'fuel_out', 'fuel_in', 'license_number', 'license_state', 'license_expiration_date',
      'insurance_provider', 'insurance_policy_number', 'insurance_expiration_date', 'second_driver_name',
      'second_driver_license_number', 'second_driver_license_state', 'second_driver_license_expiration_date',
      'damage_checkin', 'damage_checkout', 'damage_diagram_checkin', 'damage_diagram_checkout',
      'tenant_signed_at', 'tenant_signature_url', 'tenant_signed_by',
    ].map(k => [k, nulls[k]]),
  ),
  id: 1,
  customer_name: 'Test Renter',
} as AgreementReservation

function render() {
  return renderToStaticMarkup(
    <AgreementDocument
      reservation={reservation}
      tenant={{ logo_url: null, company_address: null, company_phone: null, agreement_clauses: null }}
      car={null}
      tenantName="Test Rentals LLC"
      accentColor="#c0c0c0"
      signatureSlot={<div>SIGNATURE_SLOT</div>}
    />,
  )
}

describe('Agreement — Florida s. 627.7263 insurance notice', () => {
  it('states the renter’s insurance is primary using the statutory language', () => {
    const html = render()
    expect(html).toContain('data-testid="fl-insurance-notice"')
    expect(html).toMatch(
      /LIABILITY INSURANCE AND PERSONAL INJURY PROTECTION INSURANCE OF ANY AUTHORIZED\s+RENTAL OR LEASING DRIVER IS PRIMARY/,
    )
    expect(html).toContain('SS. 324.021(7) AND 627.736, FLORIDA STATUTES')
  })

  it('renders the notice in at least 10-point type', () => {
    const html = render()
    const notice = html.slice(html.indexOf('fl-insurance-notice'))
    const size = /font-size:\s*(\d+(?:\.\d+)?)pt/.exec(notice)
    expect(size).not.toBeNull()
    expect(Number(size![1])).toBeGreaterThanOrEqual(10)
  })

  it('places the notice before the renter signature', () => {
    const html = render()
    expect(html.indexOf('fl-insurance-notice')).toBeLessThan(html.indexOf('SIGNATURE_SLOT'))
  })

  it('no longer says optional coverage is sold by the operator', () => {
    const html = render()
    expect(html).not.toContain('purchased from us')
    expect(html).toContain('licensed third-party insurance provider')
  })
})
