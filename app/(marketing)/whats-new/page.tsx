import type { Metadata } from 'next'
import ArticleShell, { articleMetadata } from '@/components/marketing/ArticleShell'
import WhatsNewList from '@/components/marketing/WhatsNewList'

const TITLE = 'What’s New in éPure Drive | Product Updates'
const DESCRIPTION =
  'Everything we shipped for car rental operators, newest first: owner portal, owner payouts, team jobs, renter ID checks, deposit holds and more.'

export const metadata: Metadata = {
  ...articleMetadata({ title: TITLE, description: DESCRIPTION, path: '/whats-new', type: 'website' }),
  alternates: {
    canonical: 'https://epuredrive.com/whats-new',
    languages: {
      en: 'https://epuredrive.com/whats-new',
      es: 'https://epuredrive.com/es/novedades',
      'x-default': 'https://epuredrive.com/whats-new',
    },
  },
}

export default function WhatsNewPage() {
  return (
    <ArticleShell
      badge="What’s new"
      title={<>What we <span className="text-gradient">shipped</span></>}
      intro="éPure Drive runs a real rental fleet in Miami, so it gets better every week. Here is what changed, newest first."
      breadcrumbs={[
        { name: 'Home', path: '/' },
        { name: 'What’s new', path: '/whats-new' },
      ]}
    >
      <WhatsNewList lang="en" />
    </ArticleShell>
  )
}
