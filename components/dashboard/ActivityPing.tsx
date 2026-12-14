'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { shouldPing } from '@/lib/tenant/activity'

const STORAGE_KEY = 'epd:activity-ping'

/**
 * Tells the server this company is using the dashboard: when it opens, when
 * the tab or installed app comes back to the front, and on page changes.
 * At most one request per 10 minutes per browser. Renders nothing.
 */
export default function ActivityPing() {
  const pathname = usePathname()

  useEffect(() => {
    function ping() {
      if (document.visibilityState !== 'visible') return
      const now = Date.now()
      let last = 0
      try {
        last = Number(window.localStorage.getItem(STORAGE_KEY)) || 0
      } catch {}
      if (!shouldPing(last, now)) return
      try {
        window.localStorage.setItem(STORAGE_KEY, String(now))
      } catch {}
      fetch('/api/activity', { method: 'POST', keepalive: true }).catch(() => {})
    }

    ping()
    document.addEventListener('visibilitychange', ping)
    return () => document.removeEventListener('visibilitychange', ping)
  }, [pathname])

  return null
}
