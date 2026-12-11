type Lang = 'en' | 'es'

const COPY: Record<Lang, {
  label: string
  title: string
  subtitle: string
  planBadge: string
  cards: { title: string; body: string; bullets: string[] }[]
}> = {
  en: {
    label: 'New · Renter protection',
    title: 'Know who’s driving.\nKeep the deposit on the card.',
    subtitle: 'Verify every online renter and hold the security deposit on their card, without chasing anyone after the trip.',
    planBadge: 'Included in Pro and Max',
    cards: [
      {
        title: 'Driver’s license verification',
        body: 'After an online booking, your renter gets an email to photograph their license and take a selfie. Stripe Identity checks that the license is real and that it’s them.',
        bullets: ['License + live selfie match', 'Status right on the booking', 'Send the link from any booking'],
      },
      {
        title: 'Security deposit held on the card',
        body: 'The card used at checkout is saved, and your deposit is held on pickup day. When the car comes back, release it or charge only what you need.',
        bullets: ['Held automatically on pickup day', 'Release or charge part of it', 'Re-held on longer rentals'],
      },
    ],
  },
  es: {
    label: 'Nuevo · Protección al rentar',
    title: 'Sabe quién maneja tu auto.\nY deja el depósito en la tarjeta.',
    subtitle: 'Verifica a cada cliente que reserva online y retén el depósito en su tarjeta, sin perseguir a nadie después del viaje.',
    planBadge: 'Incluido en Pro y Max',
    cards: [
      {
        title: 'Verificación de licencia',
        body: 'Después de una reserva online, tu cliente recibe un email para fotografiar su licencia y tomarse una selfie. Stripe Identity confirma que la licencia es real y que es la misma persona.',
        bullets: ['Licencia y selfie en vivo', 'El estado aparece en la reserva', 'Envía el enlace desde cualquier reserva'],
      },
      {
        title: 'Depósito retenido en la tarjeta',
        body: 'La tarjeta del checkout queda guardada y el depósito se retiene el día de la recogida. Cuando el auto vuelve, lo liberas o cobras solo lo que necesitas.',
        bullets: ['Se retiene solo el día de la recogida', 'Libéralo o cobra una parte', 'Se vuelve a retener en rentas largas'],
      },
    ],
  },
}

const ICONS = [
  <svg key="id" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z" />
  </svg>,
  <svg key="card" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
  </svg>,
]

interface Props {
  lang?: Lang
  /** Show which plans include it (hidden while every account gets every feature). */
  showPlan?: boolean
}

export default function RenterProtection({ lang = 'en', showPlan = true }: Props) {
  const t = COPY[lang]
  return (
    <section className="relative py-24 bg-black overflow-hidden" id="renter-protection" lang={lang}>
      <div className="section-divider absolute top-0 left-0 right-0" />
      <div className="max-w-6xl mx-auto px-6 relative z-10">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 bg-white/[0.05] border border-white/[0.09] rounded-full px-4 py-1.5 mb-5">
            <span className="text-[11px] font-bold tracking-[0.25em] text-charcoal uppercase">{t.label}</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-5 tracking-tight whitespace-pre-line">{t.title}</h2>
          <p className="text-lg text-charcoal font-light max-w-2xl mx-auto">{t.subtitle}</p>
          {showPlan && (
            <p className="mt-5 text-[11px] font-bold tracking-widest uppercase text-silver">{t.planBadge}</p>
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {t.cards.map((card, i) => (
            <div key={card.title} className="glass rounded-2xl p-8 text-left relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-white/20 to-transparent" />
              <div className="w-11 h-11 rounded-xl bg-white/[0.06] border border-white/[0.10] flex items-center justify-center text-grey mb-6">
                {ICONS[i]}
              </div>
              <h3 className="text-2xl font-bold text-white mb-4 tracking-tight">{card.title}</h3>
              <p className="text-grey leading-relaxed mb-6 font-light">{card.body}</p>
              <ul className="space-y-3">
                {card.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-3 text-silver text-sm">
                    <span className="w-5 h-5 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                      <svg className="w-3 h-3 text-grey" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
