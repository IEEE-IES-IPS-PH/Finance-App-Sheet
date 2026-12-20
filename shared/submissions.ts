/** @fileoverview What each committee sends to Finance, from "Other Committee Involvements" in the requests PDF. */

import type { FieldDef, FormType } from './forms'
import type { Committee } from './org'

export interface SubmissionKind {
  key: string
  committee: Committee
  name: string
  purpose: string
  /** Whether it carries quotation-style items (particulars, establishment, quantity, unit price). */
  hasItems: boolean
  fields: FieldDef[]
  /** Form that Finance can start from the items. */
  startsForm?: FormType
}

export const SUBMISSION_STATUSES = ['Submitted', 'Received', 'Needs changes', 'Used'] as const
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number]

export const SUBMISSION_KINDS: SubmissionKind[] = [
  {
    key: 'participants',
    committee: 'Events',
    name: 'List of participants',
    purpose: 'Cross-check expected funds from paid events and allocate food for face-to-face participants.',
    hasItems: false,
    fields: [
      { key: 'f2f', label: 'Face-to-face participants', type: 'number' },
      { key: 'online', label: 'Online participants', type: 'number' },
      { key: 'paid', label: 'Paid participants', type: 'number' },
    ],
  },
  {
    key: 'events-quotations',
    committee: 'Events',
    name: 'Quotations for the LoVE',
    purpose: 'Every possible expense of the event, so Finance can allocate funds.',
    hasItems: true,
    fields: [],
    startsForm: 'love',
  },
  {
    key: 'equipment-request',
    committee: 'Logistics',
    name: 'Equipment procurement request',
    purpose: 'Equipment that needs to be bought and is not tied to one event.',
    hasItems: true,
    fields: [{ key: 'justification', label: 'Justification', type: 'textarea', full: true }],
    startsForm: 'epf',
  },
  {
    key: 'logistics-receipts',
    committee: 'Logistics',
    name: 'Official receipts for travel and delivery (LOE)',
    purpose: 'Receipts for travel expenses and deliveries, if applicable.',
    hasItems: true,
    fields: [],
    startsForm: 'loe',
  },
  {
    key: 'volunteer-gcash',
    committee: 'HR',
    name: 'GCash details of volunteers',
    purpose: 'So Finance can send allowances. The volunteer list itself is the LOV form.',
    hasItems: false,
    fields: [],
  },
  {
    key: 'partnership-love',
    committee: 'Partnership',
    name: 'Inputs for the LoVE',
    purpose: 'Partnership-related expenses to include in the event’s LoVE.',
    hasItems: true,
    fields: [],
    startsForm: 'love',
  },
]

export const SUBMISSION_MAP = Object.fromEntries(SUBMISSION_KINDS.map((k) => [k.key, k])) as Record<string, SubmissionKind>
