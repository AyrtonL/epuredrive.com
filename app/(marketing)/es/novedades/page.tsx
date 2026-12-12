import type { Metadata } from 'next'
import ArticleShell, { articleMetadata } from '@/components/marketing/ArticleShell'
import WhatsNewList from '@/components/marketing/WhatsNewList'

const TITLE = 'Novedades de éPure Drive | Lo que lanzamos'
const DESCRIPTION =
  'Todo lo que lanzamos para empresas de rent a car, lo más nuevo primero: portal para dueños, pagos a dueños, tareas del equipo, verificación de identidad y más.'

export const metadata: Metadata = {
  ...articleMetadata({ title: TITLE, description: DESCRIPTION, path: '/es/novedades', type: 'website' }),
  alternates: {
    canonical: 'https://epuredrive.com/es/novedades',
    languages: {
      en: 'https://epuredrive.com/whats-new',
      es: 'https://epuredrive.com/es/novedades',
      'x-default': 'https://epuredrive.com/whats-new',
    },
  },
}

export default function NovedadesPage() {
  return (
    <ArticleShell
      badge="Novedades"
      title={<>Lo que <span className="text-gradient">lanzamos</span></>}
      intro="éPure Drive maneja una flota real en Miami, así que mejora cada semana. Esto es lo que cambió, lo más nuevo primero."
      breadcrumbs={[
        { name: 'Inicio', path: '/es' },
        { name: 'Novedades', path: '/es/novedades' },
      ]}
      ctaTitle="Tu sitio de reservas puede estar listo hoy."
      ctaText="Sitio de reservas con tu marca, pagos online y manejo de la flota. Plan Starter gratis para siempre, sin tarjeta."
      ctaLabel="Empieza gratis"
    >
      <WhatsNewList lang="es" />
    </ArticleShell>
  )
}
