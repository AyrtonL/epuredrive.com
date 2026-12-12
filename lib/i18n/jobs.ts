// lib/i18n/jobs.ts — text for Day to day > Jobs, in the dashboard's two languages.

import type { DashLang } from './dashboard'

const en = {
  title: 'Jobs',
  description: "Each day's handoffs, returns and cleanings, who does each one, and what's done.",
  today: 'Today',
  prev: 'Previous day',
  next: 'Next day',
  all: 'All',
  mine: 'Mine',
  open: 'Not done',
  unassigned: 'Nobody yet',
  pickup: 'Handoff',
  delivery: 'Delivery',
  return: 'Return',
  cleaning: 'Cleaning',
  afterReturn: 'after return',
  noTime: 'No time set',
  nobody: 'Nobody yet',
  done: 'Done',
  markDone: 'Mark done',
  undo: 'Not done',
  doneBy: (name: string, time: string) => `Done by ${name} at ${time}`,
  doneAt: (time: string) => `Done at ${time}`,
  summary: (done: number, total: number, unassigned: number) =>
    `${done} of ${total} done${unassigned ? ` · ${unassigned} with nobody yet` : ''}`,
  empty: 'No handoffs or returns this day.',
  emptyFilter: 'Nothing here with this filter.',
  booking: 'Booking',
  call: 'Call',
  assignTo: 'Who does it',
  soloHint: 'Invite your team in Settings > Roles to give each job to someone.',
  error: 'Could not save. Try again.',
}

type JobsText = { [K in keyof typeof en]: (typeof en)[K] extends (...a: infer A) => string ? (...a: A) => string : string }

const es: JobsText = {
  title: 'Tareas',
  description: 'Las entregas, devoluciones y limpiezas de cada día, quién hace cada una y qué está hecho.',
  today: 'Hoy',
  prev: 'Día anterior',
  next: 'Día siguiente',
  all: 'Todas',
  mine: 'Mías',
  open: 'Sin hacer',
  unassigned: 'Sin asignar',
  pickup: 'Entrega',
  delivery: 'Entrega a domicilio',
  return: 'Devolución',
  cleaning: 'Limpieza',
  afterReturn: 'después de la devolución',
  noTime: 'Sin hora',
  nobody: 'Sin asignar',
  done: 'Hecha',
  markDone: 'Marcar hecha',
  undo: 'Sin hacer',
  doneBy: (name: string, time: string) => `Hecha por ${name} a las ${time}`,
  doneAt: (time: string) => `Hecha a las ${time}`,
  summary: (done: number, total: number, unassigned: number) =>
    `${done} de ${total} hechas${unassigned ? ` · ${unassigned} sin asignar` : ''}`,
  empty: 'No hay entregas ni devoluciones este día.',
  emptyFilter: 'No hay nada con este filtro.',
  booking: 'Reserva',
  call: 'Llamar',
  assignTo: 'Quién la hace',
  soloHint: 'Invita a tu equipo en Ajustes > Roles para darle cada tarea a alguien.',
  error: 'No se pudo guardar. Inténtalo de nuevo.',
}

export function jobsText(lang: DashLang): JobsText {
  return lang === 'es' ? es : en
}
export type { JobsText }
