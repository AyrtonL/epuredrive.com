import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { getFeatureFlags } from '@/lib/supabase/feature-flags'
import PageHeader from '@/components/dashboard/PageHeader'
import { listWebhookEndpoints, listDeliveries } from './actions'
import WebhookEndpointsList from './WebhookEndpointsList'
import DeliveryLog from './DeliveryLog'
import ZapierGuide from './ZapierGuide'

export default async function APIPage() {
  const { tenantId } = await requireTenantId()

  const flags = await getFeatureFlags(tenantId, ['webhooks'])

  const webhooksEnabled = flags['webhooks']

  const endpoints = await listWebhookEndpoints()
  const deliveries = await listDeliveries()

  return (
    <div className="max-w-4xl mx-auto space-y-10 animate-fade-in pb-32">
      <PageHeader title="API & Webhooks" description="Send real-time booking and payment events to your own systems." />

      {/* API keys were a mock-up with buttons that did nothing; hidden until the API exists. */}
      {/* Webhooks */}
      <WebhookEndpointsList initialEndpoints={endpoints} webhooksEnabled={webhooksEnabled} />

      {webhooksEnabled && <ZapierGuide />}

      {/* Delivery Log */}
      {webhooksEnabled && endpoints.length > 0 && (
        <DeliveryLog initialDeliveries={deliveries} />
      )}

    </div>
  )
}
