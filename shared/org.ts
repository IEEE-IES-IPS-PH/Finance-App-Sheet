// Organisation vocabulary shared by the app and the API.

/** Printed in the header of every PDF. */
export const ORG_NAME = 'IEEE IES-IPS Philippine Joint Chapter'

export const COMMITTEES = ['Finance', 'Events', 'Logistics', 'HR', 'Partnership', 'Executive'] as const
export type Committee = (typeof COMMITTEES)[number]

export const ROLES = ['member', 'cohead', 'head', 'president'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  member: 'Member',
  cohead: 'Co-Head',
  head: 'Head',
  president: 'President',
}

/** President exists only under Executive; committees have Members, Co-Heads and a Head. */
export function rolesFor(committee: Committee): Role[] {
  return committee === 'Executive' ? ['president', 'member'] : ['member', 'cohead', 'head']
}

export function isValidRole(committee: Committee, role: Role): boolean {
  return rolesFor(committee).includes(role)
}

/** Rank used so that a Head can also do a Co-Head check in the same committee. */
export const ROLE_RANK: Record<Role, number> = { member: 0, cohead: 1, head: 2, president: 3 }

export const STATUSES = ['To be Filled', 'Ongoing', 'For Approval', 'For Revision', 'Approved'] as const
export type Status = (typeof STATUSES)[number]

export const STATUS_HINT: Record<Status, string> = {
  'To be Filled': 'Created, nothing entered yet',
  Ongoing: 'Being filled up',
  'For Approval': 'Submitted and waiting for a sign-off',
  'For Revision': 'Sent back with comments',
  Approved: 'Fully signed, ready for PDF',
}

export interface SessionUser {
  id: number
  email: string
  name: string
  committee: Committee
  role: Role
  position: string
  is_admin: boolean
  must_change_password: boolean
  has_signature: boolean
}

export interface UserSummary {
  id: number
  name: string
  email: string
  committee: Committee
  role: Role
  position: string
  is_admin: boolean
  active: boolean
  has_signature: boolean
}

export function describeUser(u: { committee: Committee; role: Role }): string {
  if (u.role === 'president') return 'President'
  return `${u.committee} ${ROLE_LABELS[u.role]}`
}
