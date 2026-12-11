/**
 * A maintenance or repair expense logged in Finance can carry a "next service"
 * reminder. The reminder is stored as a car_services row with no cost (so the
 * maintenance trigger creates no second expense) and no transaction_id (so
 * editing or deleting it never touches the expense). It is tied to its expense
 * by a marker in `notes`.
 */
export const EXPENSE_REMINDER_PREFIX = 'expense:'

/** Expense categories that can carry a next-service reminder. */
export const REMINDER_CATEGORIES = new Set(['maintenance', 'repair'])

export function expenseReminderNote(expenseId: string): string {
  return `${EXPENSE_REMINDER_PREFIX}${expenseId}`
}

/** The expense id a car_services row belongs to, or null for a normal service record. */
export function expenseIdFromNote(notes: string | null | undefined): string | null {
  if (!notes || !notes.startsWith(EXPENSE_REMINDER_PREFIX)) return null
  const id = notes.slice(EXPENSE_REMINDER_PREFIX.length).trim()
  return id || null
}

export interface ExpenseReminderInput {
  mileage: number | null
  next_service_date: string | null
  next_service_mileage: number | null
}

export function hasReminder(r: ExpenseReminderInput): boolean {
  return !!r.next_service_date || (r.next_service_mileage != null && r.next_service_mileage > 0)
}
