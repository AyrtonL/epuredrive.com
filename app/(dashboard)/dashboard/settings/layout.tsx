// app/dashboard/settings/layout.tsx
import SettingsNav from '@/components/dashboard/SettingsNav'

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SettingsNav />
      {children}
    </>
  )
}
