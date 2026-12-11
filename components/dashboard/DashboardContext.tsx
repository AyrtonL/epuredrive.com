'use client'

// What every dashboard client component may need from the layout without
// re-fetching it: the language, the user's role and the tenant's feature flags.

import { createContext, useContext } from 'react'
import type { DashLang } from '@/lib/i18n/dashboard'

interface DashboardContextValue {
  lang: DashLang
  role: string | null
  featureFlags: Record<string, boolean>
}

const DashboardContext = createContext<DashboardContextValue>({ lang: 'en', role: null, featureFlags: {} })

export function DashboardProvider({ value, children }: { value: DashboardContextValue; children: React.ReactNode }) {
  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>
}

export function useDashboard(): DashboardContextValue {
  return useContext(DashboardContext)
}
