// lib/navigation/dashboard-nav.ts
//
// The dashboard menu. Daily work sits at the top as plain links; the rest is
// grouped so the menu stays short. Integrations and Settings each open one
// page that lists their sections, instead of 15 links in the menu.

export interface NavItem {
  label: string
  href: string
}

export interface NavGroup {
  label: string
  children: NavItem[]
}

export type NavEntry = NavItem | NavGroup

export interface NavSection {
  title: string
  entries: NavEntry[]
}

export function isGroup(entry: NavEntry): entry is NavGroup {
  return 'children' in entry
}

export const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Day to day',
    entries: [
      { label: 'Overview', href: '/dashboard' },
      { label: 'Calendar', href: '/dashboard/calendar' },
      { label: 'Bookings', href: '/dashboard/bookings' },
      { label: 'Jobs', href: '/dashboard/jobs' },
      { label: 'Maintenance', href: '/dashboard/maintenance' },
    ],
  },
  {
    title: 'Business',
    entries: [
      { label: 'Fleet', href: '/dashboard/fleet' },
      {
        label: 'Clients',
        children: [
          { label: 'Customers', href: '/dashboard/clients/customers' },
          { label: 'Consignments', href: '/dashboard/clients/consignments' },
          { label: 'Reviews', href: '/dashboard/clients/reviews' },
        ],
      },
      {
        label: 'Finance',
        children: [
          { label: 'Reports', href: '/dashboard/finance/reports' },
          { label: 'Profit & Loss', href: '/dashboard/finance/pnl' },
          { label: 'Expenses', href: '/dashboard/finance/expenses' },
          { label: 'Taxes', href: '/dashboard/finance/taxes' },
          { label: 'ROI', href: '/dashboard/finance/roi' },
          { label: 'Utilization', href: '/dashboard/finance/utilization' },
          { label: 'Seasonal Pricing', href: '/dashboard/finance/pricing' },
        ],
      },
      { label: 'Marketing', href: '/dashboard/marketing' },
      {
        label: 'Telematics',
        children: [
          { label: 'Live Map', href: '/dashboard/telematics' },
          { label: 'Trips', href: '/dashboard/telematics/trips' },
          { label: 'Alerts', href: '/dashboard/telematics/alerts' },
          { label: 'Geofences', href: '/dashboard/telematics/geofences' },
          { label: 'Devices', href: '/dashboard/telematics/devices' },
        ],
      },
    ],
  },
  {
    title: 'Account',
    entries: [
      { label: 'Integrations', href: '/dashboard/integrations' },
      { label: 'Settings', href: '/dashboard/settings' },
    ],
  },
]

export const ADMIN_NAV: NavGroup = {
  label: 'Admin',
  children: [
    { label: 'Tenants', href: '/dashboard/admin/tenants' },
    { label: 'Tenant Feedback', href: '/dashboard/admin/tenant-feedback' },
    { label: 'Platform Stats', href: '/dashboard/admin/stats' },
    { label: 'Plans & Billing', href: '/dashboard/admin/plans' },
    { label: 'All Users', href: '/dashboard/admin/users' },
    { label: 'Support Tickets', href: '/dashboard/admin/support' },
    { label: 'Feature Flags', href: '/dashboard/admin/flags' },
    { label: 'System Logs', href: '/dashboard/admin/logs' },
  ],
}

/** The sections of Settings, shown as tabs on every settings page. */
export const SETTINGS_SECTIONS: NavItem[] = [
  { label: 'General', href: '/dashboard/settings' },
  { label: 'Payments & Invoices', href: '/dashboard/settings/payments' },
  { label: 'Billing & Plans', href: '/dashboard/settings/billing' },
  { label: 'Team & Roles', href: '/dashboard/settings/roles' },
  { label: 'Notifications', href: '/dashboard/settings/notifications' },
  { label: 'Rental Extras', href: '/dashboard/settings/extras' },
  { label: 'Taxes', href: '/dashboard/settings/taxes' },
  { label: 'Rental Agreement', href: '/dashboard/settings/agreement' },
  { label: 'Security', href: '/dashboard/settings/security' },
  { label: 'Custom Domain', href: '/dashboard/settings/domain' },
  { label: 'API & Webhooks', href: '/dashboard/settings/api' },
]

/** The integrations, each with its own page. */
export const INTEGRATIONS: (NavItem & { logo: { src: string; width: number; height: number } })[] = [
  { label: 'Turo', href: '/dashboard/integrations/turo', logo: { src: '/assets/logos/turo.svg', width: 88, height: 32 } },
  { label: 'QuickBooks', href: '/dashboard/integrations/quickbooks', logo: { src: '/assets/logos/quickbooks.svg', width: 270, height: 69 } },
  { label: 'Bouncie', href: '/dashboard/integrations/bouncie', logo: { src: '/assets/logos/bouncie.svg', width: 130, height: 26 } },
  { label: 'Google Calendar', href: '/dashboard/integrations/google-calendar', logo: { src: '/assets/logos/google-calendar.svg', width: 200, height: 200 } },
]

/** Menu entries hidden when the tenant's plan doesn't include the feature. */
export function flagHiddenLabels(flags: Record<string, boolean>): string[] {
  const items: string[] = []
  if (!flags['turo_sync']) items.push('Turo')
  if (!flags['quickbooks_sync']) items.push('QuickBooks')
  if (!flags['custom_domains']) items.push('Custom Domain')
  if (!flags['api_access'] && !flags['webhooks']) items.push('API & Webhooks')
  if (!flags['bouncie_telematics']) items.push('Telematics', 'Bouncie')
  return items
}

/** Every link the dashboard menus point at, so only the most specific one lights up. */
export const ALL_NAV_HREFS: string[] = [
  ...NAV_SECTIONS.flatMap((s) => s.entries),
  ADMIN_NAV,
].flatMap((e) => (isGroup(e) ? e.children.map((c) => c.href) : [e.href]))
