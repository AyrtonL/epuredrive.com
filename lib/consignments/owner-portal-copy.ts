// lib/consignments/owner-portal-copy.ts — the words on the owner portal page,
// in English and Spanish. Plain language: owners are not accountants.

import type { SiteLang } from '@/lib/i18n/site'

const EN = {
  invalid: 'This link is no longer valid. Ask the company for a new one.',
  portal: 'Owner portal',
  language: 'Language',
  hi: (name: string) => `Hi ${name}`,
  intro: 'What your cars earned, your part, and what is still to be paid to you. It updates as trips end.',

  // Overview
  overview: 'Overview',
  sinceStart: 'Since the start',
  toBePaid: 'Still to be paid to you',
  inFavor: (company: string) => `Balance in favor of ${company}`,
  paidSoFar: 'Already paid to you',
  yourShare: 'Your share',
  carsEarned: 'Your cars earned',
  balanceNote: 'Still to be paid = your share since the start − what was already paid to you.',
  inFavorNote:
    'Your part of the expenses, or the payments you got, are more than your share so far. It comes out of what your cars earn next.',
  thisYear: (y: string) => `This year (${y})`,
  trips: 'Trips completed',
  byCar: 'Your cars, since the start',
  split: 'Your split',
  ofTrips: 'of trips',
  ofExpenses: 'of expenses',
  noCars: 'No cars are assigned to you yet.',

  // Month by month
  monthByMonth: 'Month by month',
  monthHelp: 'Each trip counts in the month it ends.',
  monthShare: 'Your share this month',
  monthNegative: 'This month is negative',
  tripsPart: 'Your part of trips',
  expensesPart: 'Your part of expenses',
  howCalculated: 'How your share is calculated',
  negativeNote:
    'This month your part of the expenses was more than your part of the trips. The difference comes out of your total, so it lowers what is still to be paid to you.',
  inProgress: 'Trips still in progress, counted when they end',
  expenses: 'Expenses this month',
  expensesHelp: 'Only your part of each expense comes out of your share.',
  noExpenses: 'No expenses this month.',
  of: 'of',
  thisExpense: 'This expense',
  usual: 'usual',
  history: 'Last 12 months',
  month: 'Month',
  earned: 'Earned',
  payments: 'Payments to you',
  forMonth: 'for',
  contact: 'Questions about your statement?',
  privacy: 'Renter names and contact details are never shown here.',
}

export type OwnerPortalCopy = typeof EN

const ES: OwnerPortalCopy = {
  invalid: 'Este enlace ya no es válido. Pide uno nuevo a la empresa.',
  portal: 'Portal del dueño',
  language: 'Idioma',
  hi: (name: string) => `Hola ${name}`,
  intro: 'Lo que generaron tus autos, tu parte y lo que falta pagarte. Se actualiza cuando terminan los viajes.',

  overview: 'Resumen general',
  sinceStart: 'Desde el inicio',
  toBePaid: 'Pendiente de pago',
  inFavor: (company: string) => `Saldo a favor de ${company}`,
  paidSoFar: 'Ya cobrado',
  yourShare: 'Tu parte',
  carsEarned: 'Generaron tus autos',
  balanceNote: 'Pendiente de pago = tu parte desde el inicio − lo que ya cobraste.',
  inFavorNote:
    'Tu parte de los gastos, o los pagos que recibiste, son más que tu parte hasta hoy. Se descuenta de lo que generen tus autos después.',
  thisYear: (y: string) => `Este año (${y})`,
  trips: 'Viajes terminados',
  byCar: 'Tus autos, desde el inicio',
  split: 'Tu porcentaje',
  ofTrips: 'de los viajes',
  ofExpenses: 'de los gastos',
  noCars: 'Todavía no tienes autos asignados.',

  monthByMonth: 'Mes a mes',
  monthHelp: 'Cada viaje cuenta en el mes en que termina.',
  monthShare: 'Tu parte este mes',
  monthNegative: 'Este mes quedó en negativo',
  tripsPart: 'Tu parte de los viajes',
  expensesPart: 'Tu parte de los gastos',
  howCalculated: 'Cómo se calcula tu parte',
  negativeNote:
    'Este mes tu parte de los gastos fue mayor que tu parte de los viajes. La diferencia se resta de tu total, así que baja lo que falta pagarte.',
  inProgress: 'Viajes en curso, se suman cuando terminan',
  expenses: 'Gastos del mes',
  expensesHelp: 'De cada gasto solo se descuenta tu parte.',
  noExpenses: 'No hay gastos este mes.',
  of: 'de',
  thisExpense: 'Este gasto',
  usual: 'normal',
  history: 'Últimos 12 meses',
  month: 'Mes',
  earned: 'Generado',
  payments: 'Pagos que recibiste',
  forMonth: 'por',
  contact: '¿Preguntas sobre tu estado de cuenta?',
  privacy: 'Aquí nunca se muestran nombres ni datos de contacto de los clientes.',
}

export function ownerPortalCopy(lang: SiteLang): OwnerPortalCopy {
  return lang === 'es' ? ES : EN
}
