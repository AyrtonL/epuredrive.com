// How to send éPure Drive events to Zapier using the webhooks on this page.
// Zapier's "Webhooks by Zapier" Catch Hook trigger accepts our JSON POST as is.

const STEPS = [
  'In Zapier, create a Zap and pick "Webhooks by Zapier" as the trigger, with the event "Catch Hook".',
  'Copy the webhook URL Zapier gives you (it starts with https://hooks.zapier.com/).',
  'Here, click Add Endpoint, paste that URL, choose the events you want and save.',
  'Click Send test on the endpoint so Zapier receives a sample, then finish the Zap with any action: a Google Sheets row, a Slack message, a CRM contact, and so on.',
]

const FIELDS = [
  ['event', 'booking.created, booking.updated, booking.cancelled or payment.received'],
  ['timestamp', 'when it happened'],
  ['data', 'the booking or payment details (customer, car, dates, amounts)'],
]

export default function ZapierGuide() {
  return (
    <div className="glass border border-white/10 rounded-3xl p-8 space-y-5">
      <div className="space-y-1">
        <h3 className="text-white font-bold text-base">Connect to Zapier</h3>
        <p className="text-white/45 text-xs leading-relaxed">
          Send new bookings, changes, cancellations and payments to the other apps you use, through Zapier.
          Webhooks by Zapier is one of Zapier&apos;s premium apps, so it needs a paid Zapier plan.
        </p>
      </div>
      <ol className="space-y-2 list-decimal list-inside text-sm text-white/70">
        {STEPS.map((s) => (
          <li key={s} className="leading-relaxed">{s}</li>
        ))}
      </ol>
      <div className="space-y-2">
        <p className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em]">What each event carries</p>
        <ul className="space-y-1 text-xs text-white/50">
          {FIELDS.map(([k, v]) => (
            <li key={k}>
              <span className="font-mono text-white/70">{k}</span>: {v}
            </li>
          ))}
        </ul>
        <p className="text-xs text-white/40 leading-relaxed">
          Each request also has an X-Webhook-Signature header you can check with the endpoint&apos;s secret if you want to be sure it came from us.
        </p>
      </div>
    </div>
  )
}
