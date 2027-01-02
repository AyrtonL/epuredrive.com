import { notFound } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import AgreementSigner from './AgreementSigner'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { signAgreementFileUrl } from '@/lib/agreements/storage'

interface Props {
  params: Promise<{ slug: string; token: string }>
}

export default async function AgreementPage(props: Props) {
  const params = await props.params;
  const supabase = createAdminClient()

  // Fetch reservation by token
  const { data: reservation } = await supabase
    .from('reservations')
    .select('*')
    .eq('agreement_token', params.token)
    .single()

  if (!reservation) notFound()

  // Fetch tenant
  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, name, brand_name, slug, logo_url, primary_color, accent_color, company_address, company_phone, agreement_clauses, agreement_template_url, plan')
    .eq('id', reservation.tenant_id)
    .single()

  if (!tenant) notFound()

  // Fetch car info
  const { data: car } = await supabase
    .from('cars')
    .select('make, model, model_full, year, vin, transmission, color, plate, miles_per_day, extra_mile_fee')
    .eq('id', reservation.car_id)
    .maybeSingle()

  const tenantName = tenant.brand_name || tenant.name
  const carName = car ? `${carDisplayName(car)}` : 'Vehicle'
  const accentColor = tenant.primary_color || '#00d2ff'

  // license-photos is a private bucket (PII) — resolve short-lived signed
  // URLs server-side with the admin client rather than exposing paths to the
  // (unauthenticated) customer-facing page.
  const SIGNED_URL_TTL = 60 * 60 // 1 hour, enough to view/print/download the agreement
  const [licensePhotoUrl, secondDriverLicensePhotoUrl] = await Promise.all([
    reservation.license_photo_path
      ? supabase.storage
          .from('license-photos')
          .createSignedUrl(reservation.license_photo_path, SIGNED_URL_TTL)
          .then(({ data }) => data?.signedUrl ?? null)
      : null,
    reservation.second_driver_license_photo_path
      ? supabase.storage
          .from('license-photos')
          .createSignedUrl(reservation.second_driver_license_photo_path, SIGNED_URL_TTL)
          .then(({ data }) => data?.signedUrl ?? null)
      : null,
  ])

  // agreements is a private bucket too: swap stored signature / PDF / template
  // links for signed URLs. The stored values stay untouched in the database
  // (the signature URL is part of the agreement's tamper-evidence hash).
  const [customerSignatureUrl, tenantSignatureUrl, agreementPdfUrl, templateUrl] = await Promise.all([
    signAgreementFileUrl(supabase, reservation.agreement_signature_url),
    signAgreementFileUrl(supabase, reservation.tenant_signature_url),
    signAgreementFileUrl(supabase, reservation.agreement_pdf_url),
    signAgreementFileUrl(supabase, tenant.agreement_template_url),
  ])
  const reservationForView = {
    ...reservation,
    agreement_signature_url: customerSignatureUrl,
    tenant_signature_url: tenantSignatureUrl,
    agreement_pdf_url: agreementPdfUrl,
  }
  const tenantForView = { ...tenant, agreement_template_url: templateUrl }

  return (
    <AgreementSigner
      reservation={reservationForView}
      tenant={tenantForView as any}
      car={car}
      tenantName={tenantName}
      carName={carName}
      accentColor={accentColor}
      token={params.token}
      licensePhotoUrl={licensePhotoUrl}
      secondDriverLicensePhotoUrl={secondDriverLicensePhotoUrl}
    />
  )
}
