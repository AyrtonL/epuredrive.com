'use client'

import { useState, useEffect } from 'react'
import GoogleAnalytics from './GoogleAnalytics'
import GoogleAds from './GoogleAds'
import MetaPixel from './MetaPixel'
import { getStoredConsent } from './CookieConsentBanner'

interface Props {
  /**
   * Rental-company booking sites load the company's own pixel instead
   * (TenantMetaPixel). The platform pixel's fbq('track', 'PageView') reaches
   * every pixel on the page, so loading both double-counted their visits.
   */
  isTenantSite?: boolean
}

export default function CookieConsentManager({ isTenantSite = false }: Props) {
  const [consented, setConsented] = useState(false)

  useEffect(() => {
    setConsented(getStoredConsent() === 'granted')

    function handleConsentUpdate(e: CustomEvent<string>) {
      if (e.detail === 'granted') setConsented(true)
    }

    window.addEventListener('cookie-consent-update', handleConsentUpdate as EventListener)
    return () => {
      window.removeEventListener('cookie-consent-update', handleConsentUpdate as EventListener)
    }
  }, [])

  if (!consented) return null

  return (
    <>
      <GoogleAnalytics />
      <GoogleAds />
      {!isTenantSite && <MetaPixel />}
    </>
  )
}
