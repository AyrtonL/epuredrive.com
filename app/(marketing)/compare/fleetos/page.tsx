import type { Metadata } from 'next'
import Link from 'next/link'
import ArticleShell, { articleMetadata, buildArticleSchema } from '@/components/marketing/ArticleShell'

const PATH = '/compare/fleetos'
const TITLE = 'éPure Drive vs FleetOS (2026) | éPure Drive'
const DESCRIPTION =
  'éPure Drive vs FleetOS: pricing, features and fit for Turo hosts. FleetOS starts at $39/month for 5 cars after a setup call; éPure Drive Starter is free forever.'
const PUBLISHED = '2026-12-14'

export const metadata: Metadata = articleMetadata({ title: TITLE, description: DESCRIPTION, path: PATH })

export default function CompareFleetOSPage() {
  return (
    <ArticleShell
      badge="Comparison"
      title={<>éPure Drive vs <span className="text-gradient">FleetOS</span></>}
      intro="FleetOS is built for Turo hosts who want profit per car and an investor portal. éPure Drive is built for operators who want direct bookings on their own site, paid into their own Stripe or Square account, alongside Turo. Here is the comparison."
      updated="December 14, 2026"
      breadcrumbs={[
        { name: 'Home', path: '/' },
        { name: 'éPure Drive vs FleetOS', path: PATH },
      ]}
      schema={[buildArticleSchema({ headline: 'éPure Drive vs FleetOS', description: DESCRIPTION, path: PATH, datePublished: PUBLISHED })]}
    >
      <p className="callout">
        <strong>Short answer:</strong> pick FleetOS if most of your trips run on Turo and you want automatic Turo
        imports through a Chrome extension, an AI assistant and a replace-or-keep forecast. Pick éPure Drive if you
        want to grow direct bookings on your own branded site, start with no monthly fee and no setup call, and sync
        to QuickBooks.
      </p>

      <h2>Pricing</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th></th>
              <th>éPure Drive</th>
              <th>FleetOS</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Entry plan</td>
              <td>Starter: $0 / month, forever, up to 5 vehicles</td>
              <td>Starter: $39 / month, up to 5 cars</td>
            </tr>
            <tr>
              <td>Larger fleets</td>
              <td>Pro $19 / month (25 vehicles) and Max $39 / month (60 vehicles) after launch; every feature included during the launch period</td>
              <td>Operator $79 (10 cars), Fleet $129 (25 cars), Fleet Pro $249 (unlimited) per month</td>
            </tr>
            <tr>
              <td>Getting started</td>
              <td>Free plan, no credit card, no call</td>
              <td>15-minute setup call, then a 7-day trial with a card on file</td>
            </tr>
            <tr>
              <td>Direct booking fees</td>
              <td>No platform fee, only card processing</td>
              <td>Renters pay a small booking fee; card payments carry a card fee</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="sources">
        FleetOS prices as listed on{' '}
        <a href="https://myfleetos.com/pricing" rel="nofollow noopener" target="_blank">myfleetos.com/pricing</a>{' '}
        in December 2026. Confirm current prices with FleetOS before deciding.
      </p>

      <h2>Features side by side</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Capability</th>
              <th>éPure Drive</th>
              <th>FleetOS</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Booking website</td>
              <td>Included: live on yourbrand.epuredrive.com; own domain on Pro</td>
              <td>Booking site with quote, payment, deposit and signed agreement</td>
            </tr>
            <tr>
              <td>Online payments</td>
              <td>Stripe or Square, paid into your own account</td>
              <td>Card and bank payments</td>
            </tr>
            <tr>
              <td>Turo</td>
              <td>Turo calendar sync to block double bookings, plus import of past trips from Turo’s earnings CSV</td>
              <td>Turo CSV import and Auto-Sync through a Chrome extension</td>
            </tr>
            <tr>
              <td>Profit per car</td>
              <td>Revenue, expenses and ROI per vehicle</td>
              <td>Per-car profit; replace-or-keep forecast on Fleet and up</td>
            </tr>
            <tr>
              <td>Vehicle owners</td>
              <td>Owner portal with each owner&apos;s cars, bookings, expenses and payouts</td>
              <td>Investor portal from the Operator plan</td>
            </tr>
            <tr>
              <td>Accounting</td>
              <td>QuickBooks sync</td>
              <td>Not listed on the pricing page</td>
            </tr>
            <tr>
              <td>AI assistant</td>
              <td>Not yet</td>
              <td>10 to 100 AI credits a month, by plan</td>
            </tr>
            <tr>
              <td>GPS / telematics</td>
              <td>Bouncie</td>
              <td>MooveTrax included; Bouncie and Zubie as add-ons, included on Fleet Pro</td>
            </tr>
            <tr>
              <td>Team</td>
              <td>Team roles on every plan</td>
              <td>Owner only on Starter; 1 to unlimited staff seats on higher plans</td>
            </tr>
            <tr>
              <td>Texting</td>
              <td>Email messages</td>
              <td>Texting at 2¢ per segment, pay as you go</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="sources">
        FleetOS features from its{' '}
        <a href="https://myfleetos.com/pricing" rel="nofollow noopener" target="_blank">pricing page</a>,
        December 2026.
      </p>

      <h2>When FleetOS is the better choice</h2>
      <ul>
        <li>Most of your bookings come through Turo and you want them imported automatically.</li>
        <li>You want an AI assistant and a forecast for when to replace each car.</li>
        <li>You want texting to renters built in.</li>
      </ul>

      <h2>When éPure Drive is the better choice</h2>
      <ul>
        <li>You want direct bookings on your own branded site without a fee added to the renter&apos;s total.</li>
        <li>You want to start free, without a setup call or a card on file.</li>
        <li>You keep your books in QuickBooks, or take payments through Square.</li>
      </ul>

      <h2>Switching from FleetOS</h2>
      <p>
        Sign up free, add your vehicles with photos and daily rates, connect Stripe or Square, and connect your Turo
        calendar so both channels stay in sync.
      </p>
      <p>
        Also compare: <Link href="/compare/fleetwire">éPure Drive vs Fleetwire</Link> ·{' '}
        <Link href="/compare/rentsyst">éPure Drive vs RentSyst</Link> ·{' '}
        <Link href="/pricing">éPure Drive pricing</Link>
      </p>
    </ArticleShell>
  )
}
