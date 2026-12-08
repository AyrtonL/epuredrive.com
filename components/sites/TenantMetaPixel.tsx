'use client'

import { useEffect } from 'react'
import { getStoredConsent } from '@/components/CookieConsentBanner'
import { initTenantPixel } from '@/lib/meta-pixel'
import { META_PIXEL_ID_PATTERN } from '@/lib/marketing/metaPixelId'

interface Props {
  pixelId: string | null | undefined
}

/** The rental company's own Meta Pixel on its booking site, once the visitor accepts cookies. */
export default function TenantMetaPixel({ pixelId }: Props) {
  useEffect(() => {
    if (!pixelId || !META_PIXEL_ID_PATTERN.test(pixelId)) return

    const load = () => initTenantPixel(pixelId)
    try {
      if (getStoredConsent() === 'granted') load()
    } catch {
      // storage blocked: wait for an explicit accept
    }

    function onConsent(e: Event) {
      if ((e as CustomEvent<string>).detail === 'granted') load()
    }
    window.addEventListener('cookie-consent-update', onConsent)
    return () => window.removeEventListener('cookie-consent-update', onConsent)
  }, [pixelId])

  return null
}
