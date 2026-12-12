import type { Metadata } from 'next'
import ArticleShell, { articleMetadata } from '@/components/marketing/ArticleShell'
import FreeToolsList from '@/components/marketing/FreeToolsList'

const TITLE = 'Herramientas gratis para empresas de rent a car | éPure Drive'
const DESCRIPTION =
  'Herramientas gratis para rent a car y anfitriones de Turo: una calculadora de Turo vs. reserva directa y guías paso a paso para empezar y crecer.'

export const metadata: Metadata = {
  ...articleMetadata({ title: TITLE, description: DESCRIPTION, path: '/es/herramientas', type: 'website' }),
  alternates: {
    canonical: 'https://epuredrive.com/es/herramientas',
    languages: {
      en: 'https://epuredrive.com/tools',
      es: 'https://epuredrive.com/es/herramientas',
      'x-default': 'https://epuredrive.com/tools',
    },
  },
}

export default function HerramientasPage() {
  return (
    <ArticleShell
      badge="Herramientas gratis"
      title={<>Herramientas gratis para <span className="text-gradient">tu rent a car</span></>}
      intro="Sin registrarte. Úsalas para revisar tus números y planear tu próximo paso, uses o no éPure Drive."
      breadcrumbs={[
        { name: 'Inicio', path: '/es' },
        { name: 'Herramientas', path: '/es/herramientas' },
      ]}
      ctaTitle="Tu sitio de reservas puede estar listo hoy."
      ctaText="Sitio de reservas con tu marca, pagos online y manejo de la flota. Plan Starter gratis para siempre, sin tarjeta."
      ctaLabel="Empieza gratis"
    >
      <FreeToolsList lang="es" />
    </ArticleShell>
  )
}
