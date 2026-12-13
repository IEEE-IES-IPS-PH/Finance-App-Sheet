/** @fileoverview The people in the end-to-end tests. Everyone signs in with PASSWORD. */

export const PASSWORD = 'e2e-password-1'

export interface Person {
  name: string
  email: string
  committee: 'Finance' | 'Events' | 'Logistics' | 'HR' | 'Partnership' | 'Executive'
  role: 'member' | 'cohead' | 'head' | 'president'
  position: string
}

export const PEOPLE = {
  headFinance: { name: 'Carla Mendoza', email: 'carla@finance.test', committee: 'Finance', role: 'head', position: 'Head of Finance' },
  cohead: { name: 'Marco Santos', email: 'marco@finance.test', committee: 'Finance', role: 'cohead', position: 'Finance Co-Head' },
  member: { name: 'Lia Navarro', email: 'lia@finance.test', committee: 'Finance', role: 'member', position: 'Finance Member' },
  member2: { name: 'Tomas Villa', email: 'tomas@finance.test', committee: 'Finance', role: 'member', position: 'Finance Member' },
  president: { name: 'Paolo Reyes', email: 'paolo@exec.test', committee: 'Executive', role: 'president', position: 'President' },
  headEvents: { name: 'Bea Lim', email: 'bea@events.test', committee: 'Events', role: 'head', position: 'Head of Events' },
  logistics: { name: 'Nico Tan', email: 'nico@logistics.test', committee: 'Logistics', role: 'member', position: 'Logistics Member' },
  hrMember: { name: 'Ivy Ramos', email: 'ivy@hr.test', committee: 'HR', role: 'member', position: 'HR Member' },
} satisfies Record<string, Person>

export type Who = keyof typeof PEOPLE

export const EVENTS = {
  week: { name: 'IEEE Week 2026', start_date: '2026-10-24', venue: 'DLSU Manila' },
  cohort: { name: 'TinyTapeout Cohort 4', start_date: '2027-01-10', venue: 'Online' },
}

/** The 10 expense classifications listed in the requests PDF. */
export const PDF_EXPENSE_TYPES = [
  'Honorarium/Token', 'Speaker Fee', 'Student reimbursement', 'Venue/Facilities', 'External Catering',
  'Allowances', 'Logistics/Transportation', 'Participant materials', 'Others', 'No Expense',
]
