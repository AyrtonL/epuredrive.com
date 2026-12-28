/** @jest-environment node */
import { renderToStaticMarkup } from 'react-dom/server'
import AgreementDocument, {
  type AgreementReservation,
} from '@/app/(sites)/sites/[slug]/agreement/[token]/AgreementDocument'

function render(bonzah: string | null) {
  const reservation = {
    id: 1,
    customer_name: 'Test Renter',
    bonzah_policy_number: bonzah,
  } as unknown as AgreementReservation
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

describe('Agreement — Bonzah policy', () => {
  it('shows the Bonzah policy number when the renter has one', () => {
    const html = render('BZ-12345')
    expect(html).toContain('Rental Coverage')
    expect(html).toContain('Bonzah — Policy: BZ-12345')
  })

  it('leaves the row out when there is no Bonzah policy', () => {
    const html = render(null)
    expect(html).not.toContain('Rental Coverage')
  })
})
