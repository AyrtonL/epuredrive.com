export const RECEIPTS_BUCKET = 'expense-receipts'
export const RECEIPT_MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB, matches bucket limit
export const RECEIPT_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
export const RECEIPT_SIGNED_URL_TTL = 60 * 60 // 1 hour

export function isPdfReceipt(path: string | null | undefined): boolean {
  return !!path && path.toLowerCase().endsWith('.pdf')
}
