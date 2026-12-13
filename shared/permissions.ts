/**
 * @fileoverview Who may see, edit, sign or override what. The API enforces
 * these rules and the UI mirrors them.
 */

import { FORM_MAP, FORMS, type FormDef, type FormType, type StepDef } from './forms'
import { ROLE_RANK, type Committee, type Role, type Status } from './org'

export interface Actor {
  id: number
  committee: Committee
  role: Role
  is_admin: boolean
}

const isPresident = (u: Actor) => u.role === 'president'

/** Whether the person can sign an approval step. A Head can also do the Co-Head check. */
export function canActOnStep(u: Actor, step: StepDef): boolean {
  if (step.role === 'president') return isPresident(u)
  if (step.committee && u.committee !== step.committee) return false
  return ROLE_RANK[u.role] >= ROLE_RANK[step.role] && u.role !== 'president'
}

/** Whether the person can open forms of this type, at least read-only. */
export function canViewForm(u: Actor, def: FormDef): boolean {
  if (u.is_admin || isPresident(u)) return true
  if (u.committee === def.owner) return true
  if (def.viewers?.includes(u.committee)) return true
  return def.chain.some((s) => canActOnStep(u, s))
}

export function visibleFormTypes(u: Actor): FormType[] {
  return FORMS.filter((f) => canViewForm(u, f)).map((f) => f.key)
}

/** Whether the person can create forms of this type. Only the owning committee can. */
export function canCreateForm(u: Actor, def: FormDef): boolean {
  return u.committee === def.owner || u.is_admin
}

const EDITABLE_STATUSES: Status[] = ['To be Filled', 'Ongoing', 'For Revision']

/** Whether the person can change the form's contents in its current status. */
export function canEditForm(u: Actor, def: FormDef, status: Status): boolean {
  return canCreateForm(u, def) && EDITABLE_STATUSES.includes(status)
}

/** Whether the person can set a status by hand: the owning Head, the President or an admin. */
export function canOverrideStatus(u: Actor, def: FormDef): boolean {
  if (u.is_admin || isPresident(u)) return true
  return u.committee === def.owner && u.role === 'head'
}

export function canDeleteForm(u: Actor, def: FormDef, status: Status, createdBy: number | null): boolean {
  if (canOverrideStatus(u, def)) return true
  return createdBy === u.id && (status === 'To be Filled' || status === 'Ongoing')
}

/** Whether the form is waiting on a step the person can sign. */
export function canApproveNow(u: Actor, type: FormType, status: Status, step: number): boolean {
  if (status !== 'For Approval') return false
  const s = FORM_MAP[type].chain[step - 1]
  return !!s && canActOnStep(u, s)
}

export function canSeeAllSubmissions(u: Actor): boolean {
  return u.is_admin || isPresident(u) || u.committee === 'Finance'
}

export function canManageUsers(u: Actor): boolean {
  return u.is_admin
}

export function canEditEvents(u: Actor): boolean {
  return u.is_admin || isPresident(u) || u.committee === 'Finance' || u.committee === 'Events'
}
