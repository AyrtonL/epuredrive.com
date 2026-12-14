// Dashboard usage tracking. The client pings /api/activity at most once per
// ACTIVITY_PING_GAP_MS; the database throttles again per tenant (see
// supabase/migrations/20261214140000_tenant_activity.sql).

export const ACTIVITY_PING_GAP_MS = 10 * 60 * 1000

/** True when enough time has passed since this browser's last ping. */
export function shouldPing(lastPingMs: number, nowMs: number, gapMs = ACTIVITY_PING_GAP_MS): boolean {
  if (!Number.isFinite(lastPingMs) || lastPingMs <= 0) return true
  // A clock moved backwards (or a bad stored value) shouldn't block pings for good.
  if (lastPingMs > nowMs) return true
  return nowMs - lastPingMs >= gapMs
}

/** Platform staff visits must not count as a customer using the app. */
export function shouldRecordActivity(role: string | null | undefined, tenantId: string | null | undefined): boolean {
  return !!tenantId && role !== 'superuser'
}

export interface TenantActivitySummary {
  active_days_7: number
  active_days_30: number
  sessions_30: number
}

/** Short label for the admin table: "Today", "Yesterday", "5 days ago", "Never". */
export function lastActiveLabel(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return 'Never'
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return 'Never'
  const diff = Math.max(0, now.getTime() - then)
  const mins = Math.floor(diff / 60_000)
  if (mins < 60) return mins < 1 ? 'Just now' : `${mins} min ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  return `${days} days ago`
}

/** Tenants seen in the last `days` days (by last_seen_at). */
export function countActiveSince(lastSeen: (string | null | undefined)[], days: number, now: Date = new Date()): number {
  const cutoff = now.getTime() - days * 86_400_000
  return lastSeen.filter(iso => {
    if (!iso) return false
    const t = new Date(iso).getTime()
    return !Number.isNaN(t) && t >= cutoff
  }).length
}
