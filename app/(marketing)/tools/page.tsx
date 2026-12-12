import type { Metadata } from 'next'
import ArticleShell, { articleMetadata } from '@/components/marketing/ArticleShell'
import FreeToolsList from '@/components/marketing/FreeToolsList'

const TITLE = 'Free Tools for Car Rental Operators | éPure Drive'
const DESCRIPTION =
  'Free tools for car rental and Turo hosts: a Turo vs. direct booking calculator and step-by-step guides to start and grow a rental business.'

export const metadata: Metadata = {
  ...articleMetadata({ title: TITLE, description: DESCRIPTION, path: '/tools', type: 'website' }),
  alternates: {
    canonical: 'https://epuredrive.com/tools',
    languages: {
      en: 'https://epuredrive.com/tools',
      es: 'https://epuredrive.com/es/herramientas',
      'x-default': 'https://epuredrive.com/tools',
    },
  },
}

export default function ToolsPage() {
  return (
    <ArticleShell
      badge="Free tools"
      title={<>Free tools for <span className="text-gradient">rental operators</span></>}
      intro="No sign-up needed. Use these to check your numbers and plan your next step, whether or not you use éPure Drive."
      breadcrumbs={[
        { name: 'Home', path: '/' },
        { name: 'Free tools', path: '/tools' },
      ]}
    >
      <FreeToolsList lang="en" />
    </ArticleShell>
  )
}
