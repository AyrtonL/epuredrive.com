import type { TaxCalcType, TaxLine } from '@/lib/pricing/taxes'

export interface PickupLocation {
  label: string
  address: string
  note: string
  fee: number
  maps_query: string
  /** Delivery to the customer's own address: the booking form asks for it. */
  delivery_to_customer?: boolean
}

export interface ExperiencePillar {
  title: string
  body: string
}

export interface DamageMark {
  id: string
  x: number // 0–100, percent of diagram width
  y: number // 0–100, percent of diagram height
  type: 'scratch' | 'dent' | 'crack' | 'other'
  note?: string
}

export interface HowItWorksStep {
  icon: string  // emoji or short label
  title: string
  body: string
}

export interface Tenant {
  id: string
  name: string
  slug: string
  plan: string | null
  logo_url: string | null
  /** Company-owned domain (e.g. rentals.example.com); null when the site lives on slug.epuredrive.com */
  custom_domain?: string | null
  primary_color: string | null
  accent_color: string | null
  brand_name: string | null
  tagline: string | null
  description: string | null
  hero_image_url: string | null
  whatsapp_phone: string | null
  meta_pixel_id?: string | null
  business_hours: string | null
  pickup_locations: PickupLocation[]
  company_address: string | null
  company_phone: string | null
  agreement_clauses: string | null
  agreement_template_url: string | null
  fuel_charge_per_level: number | null
  experience_pillars: ExperiencePillar[] | null
  how_it_works: HowItWorksStep[] | null
  plan_limit_warning_last_count: number | null
  square_merchant_id: string | null
  square_location_id: string | null
  payment_processor: string | null  // 'stripe' | 'square'
  card_surcharge_rate: number | null  // 0.06 = 6%, NULL treated as 0.06 default
  site_theme: 'dark' | 'light'
  // Lifecycle
  status: string | null  // 'active' | 'suspended'
  suspended_at: string | null
  suspended_reason: string | null
  // Stripe identifiers (for accurate MRR + subscription mapping)
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  // Feedback email tracking
  feedback_email_sent_at: string | null
  feedback_reminder_sent_at: string | null
  // "Add your first car" email tracking
  activation_email_sent_at?: string | null
  activation_reminder_sent_at?: string | null
  /** Signup time */
  created_at?: string | null
  /** Last dashboard visit by a team member (superuser visits excluded); throttled to 10 min */
  last_seen_at?: string | null
  /** Offer Bonzah rental coverage (by referral) on the booking site */
  bonzah_enabled?: boolean | null
  /** The operator's Bonzah link (must be on bonzah.com); null = bonzah.com */
  bonzah_url?: string | null
}

export interface Car {
  id: number
  make: string
  model: string
  model_full: string | null
  year: number | null
  daily_rate: number | null
  /** Price for 7 days; null = no weekly rate */
  weekly_rate?: number | null
  /** Price for 30 days; null = no monthly rate */
  monthly_rate?: number | null
  /** Shortest rental in days; null = 1 */
  min_days?: number | null
  /** Miles included per rental day; null = unlimited */
  miles_per_day?: number | null
  /** Price per mile over the allowance */
  extra_mile_fee?: number | null
  image_url: string | null
  gallery: string[] | null
  category: string | null
  badge: string | null
  seats: number | null
  transmission: string | null
  hp: string | null
  /** e.g. 235/55R19. Internal only, never shown on the public site. */
  tire_size?: string | null
  /** Rear tire size when it differs from the front (staggered setups). */
  tire_size_rear?: string | null
  features: string[] | null
  description: string | null
  tenant_id: string | null
  status: string | null
  turo_vehicle_id: string | null
  /** The demo car new accounts start with; hidden from the booking site. */
  is_sample?: boolean | null
  /** Rented in from someone else (not owned, not consigned) to cover bookings */
  is_external?: boolean | null
  /** What the operator pays per day for an external car; each booking adds days × this as an expense */
  external_daily_cost?: number | null
  /** Who the external car is rented from (internal note) */
  external_source?: string | null
  /** Never shown or bookable on the public booking site */
  hide_from_site?: boolean | null
  mileage: number | null
  vin: string | null
  color: string | null
  plate: string | null
  /** YYYY-MM-DD; drives the daily vehicle-document expiry alerts */
  registration_expiry?: string | null
  insurance_expiry?: string | null
  // Telematics (Bouncie) — present when car is linked to a device
  telematics_device_id: string | null
  last_seen_at: string | null
  last_lat: number | null
  last_lon: number | null
}

export interface Reservation {
  id: string
  booking_code: string
  car_id: number | null
  customer_name: string | null
  customer_email: string | null
  customer_phone: string | null
  pickup_date: string | null
  pickup_time: string | null
  return_date: string | null
  return_time: string | null
  pickup_location: string | null
  total_amount: number | null
  status: string | null
  source: string | null
  notes: string | null
  tenant_id: string | null
  created_at?: string
  license_number: string | null
  license_state: string | null
  license_country: string | null
  license_expiration_date: string | null
  license_photo_path: string | null
  insurance_provider: string | null
  insurance_policy_number: string | null
  insurance_expiration_date: string | null
  // optional second driver
  second_driver_name: string | null
  second_driver_license_number: string | null
  second_driver_license_state: string | null
  second_driver_license_expiration_date: string | null
  second_driver_license_photo_path: string | null
  agreement_token: string | null
  agreement_sent_at: string | null
  agreement_signed_at: string | null
  agreement_signed_ip: string | null
  agreement_pdf_url: string | null
  agreement_signature_url: string | null
  review_token: string | null
  // renter extras
  customer_dob: string | null
  customer_address: string | null
  customer_zip: string | null
  // charges
  security_deposit: number | null
  surcharge: number | null
  delivery_fee: number | null
  /** Taxes charged on top of total_amount (Settings > Taxes). Not revenue. */
  tax_amount?: number | null
  tax_lines?: TaxLine[] | null
  amount_outstanding: number | null
  payment_method: string | null  // 'card' | 'cash'
  // vehicle state
  odometer_out: number | null
  odometer_in: number | null
  fuel_out: string | null
  fuel_in: string | null
  // locations
  return_location: string | null
  // damage report
  damage_checkin: string | null
  damage_checkout: string | null
  damage_diagram_checkin: DamageMark[] | null
  damage_diagram_checkout: DamageMark[] | null
  // rental extras / add-ons
  extras: ReservationExtra[] | null
  // review request email tracking
  review_email_sent_at: string | null
  // D-1 "return tomorrow" customer email tracking (dedup guard)
  return_reminder_sent_at: string | null
  pickup_reminder_sent_at?: string | null
  // payment IDs
  stripe_payment_id: string | null
  stripe_session_id: string | null
  square_payment_id: string | null
  // tenant counter-signature (close-out)
  tenant_signed_at: string | null
  tenant_signature_url: string | null
  tenant_signed_by: string | null
  // Google Calendar sync
  google_calendar_event_id: string | null
  // Renter protection (Stripe Identity + deposit hold on card)
  stripe_customer_id?: string | null
  stripe_payment_method_id?: string | null
  identity_token?: string | null
  identity_session_id?: string | null
  identity_status?: string | null  // 'pending' | 'processing' | 'verified' | 'requires_input' | 'canceled'
  identity_verified_at?: string | null
  deposit_hold_intent_id?: string | null
  stripe_livemode?: boolean | null  // true = live, false = test (staging), null = before Dec 2026 (live)
  lang?: 'en' | 'es' | null  // language the renter booked in; their emails follow it (null = English)
  deposit_hold_status?: string | null  // 'scheduled' | 'held' | 'released' | 'captured' | 'expired' | 'failed'
  deposit_hold_amount?: number | null
  bonzah_requested?: boolean | null  // renter ticked "coverage from Bonzah" when booking
  bonzah_policy_number?: string | null  // Bonzah policy the renter bought (checked in Bonzah's portal)
  deposit_captured_amount?: number | null
  deposit_hold_error?: string | null
}

export interface Customer {
  id: number
  name: string
  email: string | null
  phone: string | null
  address: string | null
  dob: string | null
  zip_code: string | null
  license_number: string | null
  license_state: string | null
  license_country: string | null
  license_expiration_date: string | null
  insurance_provider: string | null
  insurance_policy_number: string | null
  insurance_expiration_date: string | null
  tenant_id: string | null
  created_at?: string
}

export interface ConsignmentOwner {
  id: string
  tenant_id: string | null
  name: string
  email: string | null
  phone: string | null
  default_percentage: number | null
  /** Owner's default share of expenses (%). NULL = same as default_percentage. */
  default_expense_percentage?: number | null
  notes: string | null
  created_at?: string | null
  /** Owner portal turned on by the operator. */
  portal_enabled?: boolean | null
  /** Bumped to make a new portal link; older links stop working. */
  portal_version?: number | null
  /** Show the owner the expense lines behind their share. */
  portal_show_expenses?: boolean | null
  /** Portal and link-email language. NULL = follow the owner's browser. */
  portal_lang?: 'en' | 'es' | null
}

/** A payment the operator made to a consignment owner (a record only). */
export interface OwnerPayout {
  id: string
  tenant_id: string
  owner_id: string
  amount: number | string
  /** YYYY-MM-DD */
  paid_on: string
  /** Optional YYYY-MM the payment covers */
  period_month: string | null
  method: string | null
  note: string | null
  created_by?: string | null
  created_at?: string | null
}

export interface Consignment {
  id: string
  car_id: number | null
  owner_id: string | null
  // Legacy owner fields — kept until the drop migration; do not read in new code.
  owner_name: string | null
  owner_email: string | null
  owner_phone: string | null
  owner_percentage: number | null
  /** Owner's share of this car's expenses (%). NULL = same as owner_percentage. */
  owner_expense_percentage?: number | null
  contract_start: string | null
  contract_end: string | null
  notes: string | null
  tenant_id: string | null
}

export interface Transaction {
  id: string
  transaction_date: string | null
  type: string | null
  category: string | null
  amount: number | null
  description: string | null
  payment_method: string | null
  car_id: number | null
  tenant_id: string | null
  /** Path in the private `expense-receipts` bucket. */
  receipt_path?: string | null
  /** Consigned car only: owner's share of THIS expense (%). NULL = consignment's general expense %. */
  owner_expense_percentage?: number | null
  /** Free-text note. On a consigned car the owner sees it in their portal. */
  notes?: string | null
}

export interface CarService {
  id: string  // uuid
  car_id: number | null
  service_date: string | null
  service_type: string | null
  description: string | null
  cost: number | null
  mileage: number | null
  mileage_interval: number | null
  provider: string | null
  next_service_date: string | null
  next_service_mileage: number | null
  notes: string | null
  tenant_id: string | null
  created_at?: string | null
  // Set by trg_maintenance_before(): the auto-created expense in `transactions`
  // that mirrors this service's cost. DB-managed — never supplied by the client.
  transaction_id?: string | null
}


export interface BlockedDate {
  id: string
  start_date: string
  end_date: string
  car_id: number | null
  reason: string | null
  tenant_id: string | null
}

export interface Profile {
  id: string
  full_name: string | null
  role: string | null
  tenant_id: string | null
  created_at?: string
  invited_by_user_id: string | null
  invite_accepted_notified_at: string | null
}

export interface RentalExtra {
  id: string
  tenant_id: string
  name: string
  description: string | null
  pricing_type: 'per_day' | 'flat'
  price: number
  is_active: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export interface ReservationExtra {
  extra_id: string
  name: string
  pricing_type: 'per_day' | 'flat'
  unit_price: number
  quantity: number  // days for per_day, 1 for flat
  subtotal: number
}

export interface TaxSetting {
  id: string
  tenant_id: string
  name: string
  rate: number        // decimal, e.g. 0.07 = 7% (0 for fixed fees)
  applies_to: string  // 'all' | 'rental' | 'service' | 'addon'
  /** 'percent' | 'per_day' | 'flat' */
  calc_type?: TaxCalcType
  /** Dollars, for per_day and flat */
  amount?: number | null
  /** per_day only: charge at most this many days */
  max_days?: number | null
  /** true = added to every booking; false = only used for the estimate in Finance > Taxes */
  charge_on_bookings?: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface TenantFeedback {
  id: string
  tenant_id: string
  rating: number  // 1–5
  comment: string | null
  created_at: string
}

export interface ReservationReview {
  id: string
  reservation_id: string
  tenant_id: string
  car_id: number | null
  rating: number
  comment: string | null
  created_at: string
}

export interface WebhookEndpoint {
  id: number
  tenant_id: string
  url: string
  description: string | null
  secret: string
  events: string[]
  active: boolean
  created_at: string
  updated_at: string
}

export interface WebhookDelivery {
  id: number
  endpoint_id: number
  tenant_id: string
  event_type: string
  payload: Record<string, unknown>
  status_code: number | null
  response_body: string | null
  error_message: string | null
  attempt: number
  delivered_at: string
}

// ── Telematics (Bouncie) ───────────────────────────────────────────────

export type TelematicsConnectionStatus = 'active' | 'expired' | 'disconnected' | 'error'

export interface TelematicsConnection {
  id: string
  tenant_id: string
  provider: 'bouncie'
  access_token: string | null
  refresh_token: string | null
  token_expires_at: string | null
  scope: string | null
  account_email: string | null
  connected_at: string
  last_sync_at: string | null
  status: TelematicsConnectionStatus
  error_message: string | null
}

export interface TelematicsDevice {
  id: string
  tenant_id: string
  connection_id: string
  imei: string
  vin: string | null
  nickname: string | null
  car_id: number | null
  last_seen_at: string | null
  battery_voltage: number | null
  online: boolean
  created_at: string
}

export interface TelematicsPosition {
  id: number
  tenant_id: string
  device_id: string
  car_id: number | null
  recorded_at: string
  lat: number
  lon: number
  speed_mph: number | null
  heading: number | null
  odometer_mi: number | null
  ignition: boolean | null
}

export interface TelematicsTrip {
  id: string
  tenant_id: string
  device_id: string
  car_id: number | null
  // reservations.id is uuid in this schema, so reservation_id is a string
  reservation_id: string | null
  started_at: string
  ended_at: string | null
  start_lat: number | null
  start_lon: number | null
  end_lat: number | null
  end_lon: number | null
  distance_mi: number | null
  duration_s: number | null
  max_speed_mph: number | null
  hard_braking_count: number
  hard_accel_count: number
  fuel_consumed_gal: number | null
  bouncie_trip_id: string | null
}

export type TelematicsEventType =
  | 'ignition_on' | 'ignition_off'
  | 'trip_start' | 'trip_end'
  | 'geofence_enter' | 'geofence_exit'
  | 'speed_exceeded'
  | 'hard_braking' | 'hard_accel'
  | 'dtc_new' | 'dtc_cleared'
  | 'battery_low'
  | 'offline' | 'online'
  | 'connection_expired'
  | 'vin_changed'

export type TelematicsSeverity = 'info' | 'warning' | 'critical'

export interface TelematicsEvent {
  id: string
  tenant_id: string
  device_id: string | null
  car_id: number | null
  event_type: TelematicsEventType
  severity: TelematicsSeverity
  occurred_at: string
  payload: Record<string, unknown>
  acknowledged_at: string | null
  acknowledged_by: string | null
}

export interface GeoJsonPolygon {
  type: 'Polygon'
  coordinates: number[][][]  // array of rings; each ring is [lon, lat] pairs, first == last
}

export interface TelematicsGeofence {
  id: string
  tenant_id: string
  name: string
  kind: 'allowed' | 'forbidden'
  polygon: GeoJsonPolygon
  applies_to: 'all' | 'specific'
  car_ids: number[]
  speed_limit_mph: number | null
  active: boolean
  created_at: string
}
