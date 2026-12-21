// components/dashboard/IntentLink.tsx
'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ComponentProps } from 'react'

/**
 * A sidebar link that prefetches only when the user shows intent (hover,
 * focus or touch), not as soon as it scrolls into view.
 *
 * The default <Link> prefetches every visible link at once. Right after
 * sign-in that fired ~9 dashboard renders in parallel, each running the
 * layout's auth + profile + tenant + flag queries, which crowded the
 * database and started extra cold server instances while the first page
 * was still loading.
 */
export default function IntentLink({ href, onMouseEnter, onFocus, onTouchStart, ...rest }: ComponentProps<typeof Link>) {
  const router = useRouter()
  const target = typeof href === 'string' ? href : null
  const warm = () => {
    if (target) router.prefetch(target)
  }
  return (
    <Link
      href={href}
      prefetch={false}
      onMouseEnter={(e) => { warm(); onMouseEnter?.(e) }}
      onFocus={(e) => { warm(); onFocus?.(e) }}
      onTouchStart={(e) => { warm(); onTouchStart?.(e) }}
      {...rest}
    />
  )
}
