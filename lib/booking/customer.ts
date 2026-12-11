// lib/booking/customer.ts
//
// Field-level validation for the public booking form, so each field can show
// its own message as the customer types instead of one error on submit.
// The phone is required: companies call or text renters about pickup and
// delivery, and bookings used to arrive with no way to reach the renter.

import { siteDict, type SiteLang } from '@/lib/i18n/site'

export interface CustomerInput {
  name: string
  email: string
  phone: string
}

export type CustomerErrors = Partial<Record<keyof CustomerInput, string>>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** 7 to 15 digits, ignoring spaces, dashes, dots, brackets and a leading +. */
export function isValidPhone(raw: unknown): boolean {
  if (typeof raw !== 'string') return false
  const digits = raw.replace(/\D/g, '')
  return digits.length >= 7 && digits.length <= 15
}

export function validateCustomer(input: CustomerInput, lang: SiteLang = 'en'): CustomerErrors {
  const t = siteDict(lang)
  const errors: CustomerErrors = {}
  if (input.name.trim().length < 2) errors.name = t.errName
  if (!EMAIL.test(input.email.trim())) errors.email = t.errEmail
  if (!input.phone.trim()) errors.phone = t.errPhone
  else if (!isValidPhone(input.phone)) errors.phone = t.errPhoneInvalid
  return errors
}
