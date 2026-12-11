// __tests__/dashboard/sidebar-icons.test.ts
//
// Every menu entry (groups, links and settings tabs) must render an icon from
// ICONS; integrations show their brand logo instead. Every entry an operator
// can see also needs a Spanish name.
import { ICONS } from '@/components/dashboard/icons'
import { ADMIN_NAV, INTEGRATIONS, NAV_SECTIONS, SETTINGS_SECTIONS, isGroup } from '@/lib/navigation/dashboard-nav'
import { navLabel } from '@/lib/i18n/dashboard'

const operatorLabels = [
  ...NAV_SECTIONS.flatMap((s) => s.entries).flatMap((e) => (isGroup(e) ? [e.label, ...e.children.map((c) => c.label)] : [e.label])),
  ...SETTINGS_SECTIONS.map((s) => s.label),
]
const adminLabels = [ADMIN_NAV.label, ...ADMIN_NAV.children.map((c) => c.label)]

describe('dashboard menu', () => {
  it('lists the main sections', () => {
    expect(operatorLabels).toContain('Overview')
    expect(operatorLabels).toContain('Profit & Loss')
    expect(INTEGRATIONS.map((i) => i.label)).toContain('Turo')
  })

  it('has an icon for every menu item', () => {
    const missing = [...operatorLabels, ...adminLabels].filter((label) => !ICONS[label])
    expect(missing).toEqual([])
  })

  it('gives every integration a logo', () => {
    expect(INTEGRATIONS.filter((i) => !i.logo.src)).toEqual([])
  })

  it('has a Spanish name for every operator menu item', () => {
    const untranslated = operatorLabels.filter((label) => navLabel(label, 'es') === label && !['General', 'Marketing'].includes(label))
    expect(untranslated).toEqual([])
  })
})
