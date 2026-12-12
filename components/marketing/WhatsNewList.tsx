import { formatWhatsNewDate, latestWhatsNew, type WhatsNewLang } from '@/lib/marketing/whats-new'

/** Dated list of what shipped, grouped by day, newest first. */
export default function WhatsNewList({ lang }: { lang: WhatsNewLang }) {
  const entries = latestWhatsNew()
  const days: { date: string; items: typeof entries }[] = []
  for (const e of entries) {
    const last = days[days.length - 1]
    if (last && last.date === e.date) last.items.push(e)
    else days.push({ date: e.date, items: [e] })
  }
  return (
    <ol className="list-none pl-0 space-y-10 !mt-0">
      {days.map((day) => (
        <li key={day.date} className="!pl-0">
          <p className="text-[11px] font-bold tracking-[0.2em] text-white/40 uppercase !mb-4">
            {formatWhatsNewDate(day.date, lang)}
          </p>
          <ul className="list-none pl-0 space-y-4">
            {day.items.map((item) => (
              <li
                key={item.title.en}
                className="!pl-0 rounded-2xl border border-white/[0.08] bg-white/[0.02] px-6 py-5"
              >
                <p className="!m-0 text-white font-semibold">{item.title[lang]}</p>
                <p className="!mt-1.5 !mb-0 text-white/55 text-[15px] leading-relaxed">{item.body[lang]}</p>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}
