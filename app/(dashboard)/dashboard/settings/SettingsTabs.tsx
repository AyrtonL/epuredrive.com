'use client'

import type { GeneralText } from '@/lib/i18n/settings-general'

const TABS = [
  { id: 'brand', key: 'tabBrand' },
  { id: 'content', key: 'tabContent' },
  { id: 'locations', key: 'tabContact' },
] as const

export type SettingsTab = (typeof TABS)[number]['id']

interface Props {
  activeTab: SettingsTab
  onChange: (tab: SettingsTab) => void
  t: GeneralText
}

export default function SettingsTabs({ activeTab, onChange, t }: Props) {
  return (
    <div role="tablist" className="flex gap-1 p-1 bg-white/[0.03] border border-white/[0.06] rounded-2xl w-fit max-w-full overflow-x-auto">
      {TABS.map(tab => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          onClick={() => onChange(tab.id)}
          className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
            activeTab === tab.id
              ? 'bg-white/10 text-white border border-white/10'
              : 'text-white/35 hover:text-white/60 border border-transparent'
          }`}
        >
          {t[tab.key]}
        </button>
      ))}
    </div>
  )
}
