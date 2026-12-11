type Lang = 'en' | 'es'

// Heroicons (outline) paths
const ICONS: Record<string, string> = {
  globe:
    'M12 21a9 9 0 100-18 9 9 0 000 18zm0 0c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3M3.6 9h16.8M3.6 15h16.8',
  card: 'M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z',
  pen: 'M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10',
  sync: 'M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99',
  calendar:
    'M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5',
  wrench:
    'M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085',
  chart: 'M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z',
  receipt:
    'M9 14.25l6-6m4.5-3.493V21.75l-3.75-1.5-3.75 1.5-3.75-1.5-3.75 1.5V4.757c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0c1.1.128 1.907 1.077 1.907 2.185zM9.75 9h.008v.008H9.75V9zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm4.125 4.5h.008v.008h-.008V13.5zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z',
  book: 'M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25',
  pin: 'M15 10.5a3 3 0 11-6 0 3 3 0 016 0z M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z',
  users:
    'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z',
  phone:
    'M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3',
}

const COPY: Record<Lang, { badge: string; title: string; subtitle: string; items: [string, string, string][] }> = {
  en: {
    badge: 'Everything in one place',
    title: 'Run the whole rental business from one dashboard.',
    subtitle: 'Stop juggling spreadsheets, texts and calendar apps. These come with every account.',
    items: [
      ['globe', 'Branded booking site', 'Your logo, cars and prices on yourbrand.epuredrive.com, or your own domain.'],
      ['card', 'Online payments', 'Renters pay by card through Stripe or Square. The money goes to your account.'],
      ['pen', 'E-signed agreements', 'Renters sign your rental agreement online before pickup. No paper.'],
      ['sync', 'Turo trips imported', 'Turo bookings flow in from your email and calendar to help avoid double bookings.'],
      ['calendar', 'Fleet calendar', 'Every car and every rental on one calendar, with dates you can block.'],
      ['wrench', 'Maintenance and recalls', 'Service reminders by date or mileage, plus recall checks for your cars.'],
      ['chart', 'Profit per car', 'Revenue, expenses, utilization and ROI for each vehicle.'],
      ['receipt', 'Tax reports', 'Sales tax and rental taxes added up for your monthly filing.'],
      ['book', 'QuickBooks sync', 'Connect QuickBooks so your accountant has the numbers.'],
      ['pin', 'GPS with Bouncie', 'Live location and mileage from Bouncie devices in your cars.'],
      ['users', 'Team and roles', 'Give staff their own login with only the access they need.'],
      ['phone', 'On your phone', 'Install the dashboard on your phone and work from the parking lot.'],
    ],
  },
  es: {
    badge: 'Todo en un solo lugar',
    title: 'Maneja todo tu rent a car desde un solo panel.',
    subtitle: 'Deja de saltar entre hojas de cálculo, mensajes y calendarios. Todo esto viene con tu cuenta.',
    items: [
      ['globe', 'Sitio de reservas con tu marca', 'Tu logo, autos y precios en tumarca.epuredrive.com o en tu propio dominio.'],
      ['card', 'Pagos online', 'Tus clientes pagan con tarjeta vía Stripe o Square. El dinero va a tu cuenta.'],
      ['pen', 'Contratos firmados online', 'El cliente firma tu contrato de alquiler online antes de retirar el auto. Sin papel.'],
      ['sync', 'Viajes de Turo importados', 'Las reservas de Turo entran desde tu email y calendario para evitar reservas dobles.'],
      ['calendar', 'Calendario de la flota', 'Todos los autos y alquileres en un calendario, con fechas que puedes bloquear.'],
      ['wrench', 'Mantenimiento y recalls', 'Recordatorios de servicio por fecha o millaje, y revisión de recalls de tus autos.'],
      ['chart', 'Ganancia por auto', 'Ingresos, gastos, uso y ROI de cada vehículo.'],
      ['receipt', 'Reportes de impuestos', 'Sales tax e impuestos de alquiler sumados para tu declaración mensual.'],
      ['book', 'Sincronización con QuickBooks', 'Conecta QuickBooks para que tu contador tenga los números.'],
      ['pin', 'GPS con Bouncie', 'Ubicación y millaje en vivo desde los dispositivos Bouncie de tus autos.'],
      ['users', 'Equipo y roles', 'Cada empleado con su propio usuario y solo los accesos que necesita.'],
      ['phone', 'En tu teléfono', 'Instala el panel en tu teléfono y trabaja desde donde estés.'],
    ],
  },
}

export default function FeatureGrid({ lang = 'en' }: { lang?: Lang }) {
  const t = COPY[lang]
  return (
    <section className="relative py-28 bg-black" id="features">
      <div className="section-divider absolute top-0 left-0 right-0" />
      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 bg-white/[0.05] border border-white/[0.10] rounded-full px-4 py-1.5 mb-5">
            <span className="text-[11px] font-bold tracking-[0.2em] text-silver uppercase">{t.badge}</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-white mb-5 tracking-tight max-w-3xl mx-auto">{t.title}</h2>
          <p className="text-lg text-silver max-w-xl mx-auto">{t.subtitle}</p>
        </div>
        <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {t.items.map(([icon, title, body]) => (
            <li
              key={title}
              className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 hover:border-white/[0.16] hover:bg-white/[0.04] transition-colors"
            >
              <span className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/[0.10] flex items-center justify-center text-white mb-4">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d={ICONS[icon]} />
                </svg>
              </span>
              <h3 className="text-white font-semibold mb-1.5">{title}</h3>
              <p className="text-sm text-silver leading-relaxed">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
