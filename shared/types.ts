/** @fileoverview Shapes exchanged between the React app and the Worker API. */

import type { FormData, Row } from './compute'
import type { FormType } from './forms'
import type { Committee, Role, Status } from './org'
import type { SubmissionStatus } from './submissions'

export interface EventRecord {
  id: number
  name: string
  start_date: string | null
  end_date: string | null
  venue: string
  drive_url: string
  notes: string
  archived: boolean
}

export interface Signoff {
  id: number
  step: number
  step_label: string
  action: 'submit' | 'approve' | 'revise' | 'status'
  user_id: number | null
  user_name: string
  user_position: string
  comment: string
  signature: string | null
  superseded: boolean
  created_at: string
}

export interface FormListItem {
  id: number
  type: FormType
  title: string
  status: Status
  step: number
  event_id: number | null
  event_name: string | null
  assignee_id: number | null
  assignee_name: string | null
  filled_by_id: number | null
  filled_by_name: string | null
  drive_url: string
  submitted_at: string | null
  approved_at: string | null
  updated_at: string
  created_at: string
  /** Label of the approval step currently waiting. */
  waiting_on: string | null
  /** The form's headline figure, such as total expenses. */
  total: number | null
  /** The form's own date, such as the activity date or month. */
  date: string | null
}

export interface FormRecord extends FormListItem {
  data: FormData
  checklist: Record<string, boolean>
  revision_note: string
  version: number
  created_by: number | null
  signoffs: Signoff[]
  can: { edit: boolean; approve: boolean; override: boolean; delete: boolean }
}

export interface HistoryEntry {
  id: number
  user_name: string
  action: string
  summary: string
  created_at: string
  has_snapshot: boolean
}

export interface SubmissionRecord {
  id: number
  committee: Committee
  kind: string
  event_id: number | null
  event_name: string | null
  title: string
  drive_url: string
  notes: string
  data: { fields: Record<string, unknown>; items: Row[] }
  status: SubmissionStatus
  remarks: string
  linked_form_id: number | null
  created_by: number | null
  created_by_name: string | null
  created_at: string
  updated_at: string
}

export interface LinkSetting {
  id: string
  label: string
  url: string
}

export interface Settings {
  links: LinkSetting[]
  /** Chart of accounts: sub-accounts by category. */
  accounts: Record<string, string[]>
}

export interface SummaryCounts {
  type: FormType
  byStatus: Record<Status, number>
  byAssignee: { assignee_id: number | null; name: string; byStatus: Record<Status, number>; total: number }[]
  total: number
}

export interface SummaryResponse {
  balance: { value: number; month: string | null; form_id: number | null } | null
  counts: SummaryCounts[]
  myQueue: FormListItem[]
  pendingSubmissions: number
}

export interface PublicUser {
  id: number
  name: string
  committee: Committee
  role: Role
  position: string
}
