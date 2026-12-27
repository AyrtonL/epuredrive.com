// lib/insurance/bonzah.ts — Bonzah rental coverage, offered by referral.
//
// The operator is a Bonzah Business Partner: the booking site shows Bonzah's
// products and disclosure as an optional, unticked choice and sends the renter
// to Bonzah's own site to buy. We never sell, price or charge the coverage.
// Bonzah requires: opt-in only (never pre-ticked), its prices unchanged, and
// its disclosure, product flyers, restricted-vehicle list and FAQ shown.
// Product wording below is Bonzah's (Embedded Insurance Compliance
// Requirements, Dec 2026); keep it as is.

export const BONZAH_DEFAULT_URL = 'https://bonzah.com'

/** Only https links on bonzah.com (or a subdomain) are accepted. */
export function isBonzahUrl(value: string | null | undefined): value is string {
  if (!value || value.length > 500) return false
  try {
    const u = new URL(value)
    const host = u.hostname.toLowerCase()
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && (host === 'bonzah.com' || host.endsWith('.bonzah.com'))
  } catch {
    return false
  }
}

/** The link the renter is sent to: the operator's own, else bonzah.com. */
export function bonzahLink(url: string | null | undefined): string {
  return isBonzahUrl(url) ? url : BONZAH_DEFAULT_URL
}

export interface BonzahProduct {
  code: string
  name: string
  summary: string
  points: string[]
  flyer: string
}

/** Bonzah's product descriptions, in English as Bonzah supplies them. */
export const BONZAH_PRODUCTS: BonzahProduct[] = [
  {
    code: 'CDW',
    name: 'Collision Damage Warranty (CDW)',
    summary: 'Covers physical damages to the rental vehicle when there is an accident with another vehicle.',
    points: [
      'Up to $35,000 Damage',
      '$1,000 Deductible',
      'Primary Insurance for accidents between vehicles',
      'Does not cover non-rental vehicle damage',
      'Excludes medical, PIM, UIM, UM and comprehensive coverage, such as mechanical issues caused by misuse, theft, vandalism, single car accident',
      'Not for commercial use. Not compatible with cars for hire and delivery services such as Uber, Lyft, DoorDash.',
    ],
    flyer: 'https://business.bonzah.com/flyers/bonzah-cdw-flyer.pdf',
  },
  {
    code: 'RCLI',
    name: "Renter's Contingent Liability Insurance (RCLI)",
    summary:
      "Covers damage to 3rd parties' property and injury when renter is at fault in accident. Does not cover rental vehicle damage or occupants (where allowed by law).",
    points: [
      'Bodily Injury - Per Person - $25,000.00 (specific to your state)',
      'Bodily Injury - Aggregate - $50,000.00 (specific to your state)',
      'Property Damage - $25,000.00 (specific to your state)',
      'Does not cover rental vehicle damage',
      'Excludes medical, PIM, UIM, and UM where allowed by law',
      'Not for commercial use. Not compatible with cars for hire and delivery services such as Uber, Lyft, DoorDash.',
    ],
    flyer: 'https://business.bonzah.com/flyers/bonzah-rcli-flyer.pdf',
  },
  {
    code: 'SLI',
    name: 'Supplemental Liability Insurance (SLI)',
    summary:
      'Supplements RCLI coverage to enhanced levels of coverage. Not a standalone or primary policy, must be purchased with RCLI. Coverage is in Excess of Any Primary Liability Coverage.',
    points: [
      'Bodily Injury - Per Person - Up to $100,000 in total',
      'Bodily Injury - Aggregate - Up to $500,000 in total',
      'Property Damage - $10,000 additional coverage',
      'Does not cover rental vehicle damage',
      'Excludes medical, PIP, UIM, and UM where allowed by law',
      'Not for commercial use. Not compatible with cars for hire and delivery services such as Uber, Lyft, DoorDash.',
    ],
    flyer: 'https://business.bonzah.com/flyers/bonzah-sli-flyer.pdf',
  },
  {
    code: 'PAI',
    name: 'Personal Accident / Personal Effects Insurance',
    summary: 'Covers life, medical expenses, and lost or damaged items. Not rental vehicle coverage.',
    points: [
      'Renter Loss of Life - $50,000',
      'Passenger Loss of Life - $5,000',
      'Accidental Medical Expense - $1,000',
      'Personal Effects Coverage - $500 with up to $25 deductible will be applied',
    ],
    flyer: 'https://business.bonzah.com/flyers/bonzah-pai-pei-flyer.pdf',
  },
]

/** Bonzah's insurance disclosure, paragraph by paragraph. */
export const BONZAH_DISCLOSURE: string[] = [
  'By purchasing coverage through this site, you acknowledge that Pablow Inc. dba Bonzah.com ("Bonzah") is the licensed broker of record and offers insurance coverage through various insurance carriers. The specific carrier issuing your policy will be identified at the time of purchase and in your policy documents.',
  'Coverage may include Collision Damage Waiver (CDW/LDW), Rental Car Liability Insurance (RCLI), and Supplemental Liability Insurance (SLI) as offered. Coverage excludes medical payments (MedPay), Personal Injury Protection (PIP), Underinsured Motorist (UIM), and Uninsured Motorist (UM) coverage where permitted by law. Full terms, conditions, limits, and exclusions are set forth in the policy documents provided at the time of purchase.',
  "Insurance is only for drivers 21 years and older with a valid driver's license and must be listed as an additional driver on the rental agreement. Unlicensed drivers are not entitled to coverage under any circumstance.",
  'The renter is responsible for any unlisted drivers. Insurance may not apply if the renter or additional driver violates the rental agreement, insurance agreement, or violates traffic regulations.',
  "By proceeding with your purchase, you agree to Bonzah.com's Terms of Service and Privacy Policy.",
]

export const BONZAH_RESTRICTED_URL = 'https://bonzah.com/included-and-restricted-vehicle-types'
export const BONZAH_FAQ_URL = 'https://bonzah.com/faq'

export type BonzahLang = 'en' | 'es'

/** Our own words around Bonzah's (the renter's language). */
export const BONZAH_COPY = {
  en: {
    heading: 'Rental coverage (optional)',
    checkbox: 'I want rental car coverage from Bonzah',
    hint: 'Bonzah is an independent insurance company. You buy coverage on Bonzah’s site after booking, before pickup, at Bonzah’s prices. It is not added to this total.',
    details: 'See what Bonzah covers',
    hideDetails: 'Hide details',
    flyer: 'Flyer',
    restricted: 'Restricted vehicles',
    faq: 'Bonzah FAQ',
    disclosureTitle: 'Insurance disclosure',
    englishOnly: '',
    confirmTitle: 'Get your Bonzah coverage',
    confirmBody: 'You asked for rental coverage from Bonzah. Buy it on Bonzah’s site before pickup, then send the policy number to your rental company.',
    confirmButton: 'Buy coverage on Bonzah',
  },
  es: {
    heading: 'Cobertura de renta (opcional)',
    checkbox: 'Quiero cobertura para el auto de renta con Bonzah',
    hint: 'Bonzah es una compañía de seguros independiente. Compras la cobertura en el sitio de Bonzah después de reservar y antes de recoger el auto, con los precios de Bonzah. No se suma a este total.',
    details: 'Ver qué cubre Bonzah',
    hideDetails: 'Ocultar detalles',
    flyer: 'Folleto',
    restricted: 'Vehículos restringidos',
    faq: 'Preguntas frecuentes de Bonzah',
    disclosureTitle: 'Aviso del seguro',
    englishOnly: 'Bonzah ofrece estas descripciones y su aviso solo en inglés.',
    confirmTitle: 'Compra tu cobertura de Bonzah',
    confirmBody: 'Pediste cobertura de renta con Bonzah. Cómprala en el sitio de Bonzah antes de recoger el auto y luego envía el número de póliza a la empresa de renta.',
    confirmButton: 'Comprar cobertura en Bonzah',
  },
} as const

/**
 * Companies that can use Bonzah while it's being tested. Everyone else sees
 * no Bonzah setting and no Bonzah offer, whatever their row says.
 */
export const BONZAH_PILOT_TENANTS: readonly string[] = ['8be5b928-ca59-4b29-a34b-75b18c9273db']

export function bonzahAvailable(tenantId: string | null | undefined): boolean {
  return !!tenantId && BONZAH_PILOT_TENANTS.includes(tenantId)
}

export interface BonzahSettings {
  enabled: boolean
  url: string
}

/**
 * The company's Bonzah settings. Read on their own so a booking page never
 * breaks over them: any error (such as the columns not existing yet) reads
 * as "off".
 */
export async function loadBonzahSettings(
  supabase: { from: (table: string) => any },
  tenantId: string,
): Promise<BonzahSettings> {
  if (!bonzahAvailable(tenantId)) return { enabled: false, url: BONZAH_DEFAULT_URL }
  try {
    const { data, error } = await supabase.from('tenants').select('bonzah_enabled, bonzah_url').eq('id', tenantId).maybeSingle()
    if (error || !data) return { enabled: false, url: BONZAH_DEFAULT_URL }
    return { enabled: data.bonzah_enabled === true, url: bonzahLink(data.bonzah_url) }
  } catch {
    return { enabled: false, url: BONZAH_DEFAULT_URL }
  }
}
