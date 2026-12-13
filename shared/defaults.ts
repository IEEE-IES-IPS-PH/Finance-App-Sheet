// Default settings written on first run. Admins edit these in Settings.
// URLs here come from the requests PDF; anything unverified is left empty (shown as "Link coming soon").

import type { Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  links: [
    { id: 'LINK-001', label: 'Finance shared drive with all financial records', url: '' },
    { id: 'LINK-002', label: 'Financial handbook on policies and procedures', url: '' },
    { id: 'LINK-003', label: 'General handbook for all chapter members', url: '' },
    { id: 'LINK-004', label: 'Blank templates for every finance form', url: 'https://drive.google.com/drive/folders/1f39fWgP7-NnFwfbtVXmTWHuGatTj-hRA' },
    { id: 'LINK-005', label: 'Sample PDFs showing how each form should look', url: 'https://drive.google.com/drive/folders/1IeBshhKf3p9o9Va45X_b6Eq5Fsz8YZnW' },
    { id: 'LINK-006', label: 'Bookkeeping sheets with the monthly and event ledgers', url: 'https://docs.google.com/spreadsheets/d/1C5YC5y4dsS9El8-gFVDkeyOPWB5MIDHbxNTIbQdU-jc/edit' },
  ],
  // Starter chart of accounts, from sub-accounts used in the bookkeeping sheets.
  // Replace with the full COA Philippines list from the "AccountSheets" tab.
  accounts: {
    Asset: ['Cash', 'Cash in bank', 'GCash', 'Equipment', 'Receivables'],
    Liability: ['Payables', 'Reimbursements payable'],
    Equity: ['Capital', 'Organizational funds'],
    Income: ['Registration', 'Donations', 'Sponsors', 'IEEE grants', 'Other income'],
    Expense: ['Event expense', 'Venue', 'Food', 'Logistics/Equipment', 'Honorarium', 'Marketing', 'Bank fees', 'Others'],
  },
}

/** Labels shipped in the first version; replaced by the descriptive ones above if never edited. */
export const LEGACY_LINK_LABELS: Record<string, string> = {
  'LINK-001': 'Finance main drive',
  'LINK-002': 'Financial handbook',
  'LINK-003': 'General handbook',
  'LINK-004': 'Forms template (TEMPLATE / HANDBOOK)',
  'LINK-005': 'PDF samples of each template',
  'LINK-006': 'Bookkeeping sheets',
}
