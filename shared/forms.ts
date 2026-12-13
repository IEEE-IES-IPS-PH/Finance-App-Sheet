// The single source of truth for every form: fields, entry tables, computed columns,
// approval chain, packet checklist and process steps. Edit content here, not in components.
//
// Sources: "IEEE IPS-IES AppSheet Requests" PDF, the layout wireframes (Frames 1–7),
// the brand mockups, and the PDF templates in the "PDF SAMPLES" Drive folder.

import { num, product, round2, sum, type FormData, type Row } from './compute'
import type { Committee, Role } from './org'

export type FormType = 'mft' | 'eft' | 'frf' | 'epf' | 'bt' | 'love' | 'loe' | 'drf' | 'vr' | 'aoa' | 'lov'
export type FormGroup = 'bookkeeping' | 'pre' | 'post' | 'hr'

export const GROUP_LABELS: Record<FormGroup, string> = {
  bookkeeping: 'Bookkeeping forms',
  pre: 'Pre-acts',
  post: 'Post-acts',
  hr: 'HR forms',
}

export type FieldType =
  | 'text' | 'textarea' | 'date' | 'time' | 'month' | 'number' | 'money'
  | 'url' | 'email' | 'tel' | 'select' | 'list' | 'formRef'

export interface FieldDef {
  key: string
  label: string
  type: FieldType
  options?: string[]
  suggestions?: string[]
  placeholder?: string
  help?: string
  required?: boolean
  full?: boolean // span the full width of the section
  listOf?: 'tel' | 'email' | 'text'
  formRef?: FormType
  defaultValue?: string
}

export interface ComputeCtx {
  rows: Row[]
  index: number
  data: FormData
}

export interface ColumnDef {
  key: string
  label: string
  type: 'text' | 'number' | 'money' | 'select' | 'date' | 'url'
  options?: string[]
  suggestions?: string[] | 'accounts'
  placeholder?: string
  width?: number // relative width
  required?: boolean
  compute?: (row: Row, ctx: ComputeCtx) => number
}

export interface TableDef {
  key: string
  title: string
  numbered?: boolean
  columns: ColumnDef[]
  totals?: string[] // column keys summed in the footer
  addLabel?: string
  note?: string
}

export interface StepDef {
  label: string // shown in the pipeline
  committee?: Committee // who may act; omitted for President
  role: Role
  signLabel: string // printed under the signature line
  printed: boolean // whether this sign-off appears on the PDF
}

export interface SummaryLine {
  label: string
  value: number
  money?: boolean
  strong?: boolean
}

export interface FormDef {
  key: FormType
  name: string
  short: string
  group: FormGroup
  owner: Committee
  entryMode: 'multi' | 'single'
  blurb: string
  pdfTitle: string
  headerSections: { title?: string; fields: FieldDef[] }[]
  tables: TableDef[]
  footer?: FieldDef[]
  chain: StepDef[]
  viewers?: Committee[] // extra committees with read-only access
  checklist?: string[]
  steps?: string[]
  titleFrom: string // field key used as the form's title
  dateFrom?: string
  currencyField?: string
  summary?: (data: FormData) => SummaryLine[]
}

/* ------------------------------------------------------------------ */
/* Shared vocabularies                                                  */
/* ------------------------------------------------------------------ */

/** Classifications listed in the requests PDF (LoVE and LOE). */
export const EXPENSE_TYPES = [
  'Honorarium/Token',
  'Speaker Fee',
  'Student reimbursement',
  'Venue/Facilities',
  'External Catering',
  'Allowances',
  'Logistics/Transportation',
  'Participant materials',
  'Others',
  'No Expense',
]

export const ACCOUNT_CATEGORIES = ['Asset', 'Liability', 'Equity', 'Income', 'Expense']

export const RATE_SUGGESTIONS = ['Early Bird', 'Regular', 'Member rate', 'Non-member rate', 'Student rate']

const PPR = 'Sections 1 & 2 from the PPR'
const EMAIL = 'Email thread'

/* ------------------------------------------------------------------ */
/* Approval chains                                                      */
/* ------------------------------------------------------------------ */

const financeChain: StepDef[] = [
  { label: 'Co-Head check', committee: 'Finance', role: 'cohead', signLabel: 'Finance Co-Head', printed: false },
  { label: 'Head of Finance', committee: 'Finance', role: 'head', signLabel: 'Head of Finance', printed: true },
  { label: 'President', role: 'president', signLabel: 'President', printed: true },
]

// The DRF template is signed by the Head of Events (confirmed in intake).
const drfChain: StepDef[] = [
  { label: 'Co-Head check', committee: 'Finance', role: 'cohead', signLabel: 'Finance Co-Head', printed: false },
  { label: 'Head of Events', committee: 'Events', role: 'head', signLabel: 'Head of Events', printed: true },
  { label: 'President', role: 'president', signLabel: 'President', printed: true },
]

const hrChain: StepDef[] = [
  { label: 'Co-Head check', committee: 'HR', role: 'cohead', signLabel: 'HR Co-Head', printed: false },
  { label: 'Head of HR', committee: 'HR', role: 'head', signLabel: 'Head of HR', printed: true },
  { label: 'President', role: 'president', signLabel: 'President', printed: true },
]

/* ------------------------------------------------------------------ */
/* Reusable field and column blocks                                     */
/* ------------------------------------------------------------------ */

const amount: ColumnDef = {
  key: 'amount', label: 'Amount', type: 'money', width: 1.2,
  compute: (r) => product(r.qty, r.unitPrice),
}
const qty: ColumnDef = { key: 'qty', label: 'Quantity', type: 'number', width: 0.8, required: true }
const unitPrice: ColumnDef = { key: 'unitPrice', label: 'Unit price', type: 'money', width: 1, required: true }
const particulars: ColumnDef = { key: 'particulars', label: 'Particulars', type: 'text', width: 2, required: true }
const establishment: ColumnDef = { key: 'establishment', label: 'Establishment', type: 'text', width: 1.6 }

const activityTitle: FieldDef = { key: 'activityTitle', label: 'Title of activity', type: 'text', required: true, full: true }
const activityDate: FieldDef = { key: 'activityDate', label: 'Date', type: 'date', required: true }

const contactBlock: FieldDef[] = [
  { key: 'projectHeads', label: 'Project head(s)', type: 'text', placeholder: 'Names, separated by commas' },
  { key: 'contactNumbers', label: 'Contact number(s)', type: 'list', listOf: 'tel', placeholder: '09XX XXX XXXX' },
  { key: 'emails', label: 'Email(s)', type: 'list', listOf: 'email', placeholder: 'name@example.com' },
]

/** Budget overview used by both ledgers (mirrors the bookkeeping sheet header). */
const budgetSections: { title: string; fields: FieldDef[] }[] = [
  {
    title: 'Budget (opening capital)',
    fields: [
      { key: 'orgFunds', label: 'Organizational funds', type: 'money' },
      { key: 'sponsorships', label: 'Sponsorships', type: 'money' },
      { key: 'ieeeGrants', label: 'IEEE Section / Society grants', type: 'money' },
      { key: 'budgetOthers', label: 'Others', type: 'money' },
    ],
  },
  {
    title: 'Cash inflow',
    fields: [
      { key: 'registrationFees', label: 'Registration fees', type: 'money' },
      { key: 'donations', label: 'Donations', type: 'money' },
      { key: 'inflowOthers', label: 'Others', type: 'money' },
    ],
  },
  {
    title: 'Overall expense',
    fields: [
      { key: 'venueExpense', label: 'Venue', type: 'money' },
      { key: 'logisticsExpense', label: 'Logistics / Equipment', type: 'money' },
      { key: 'foodExpense', label: 'Food', type: 'money' },
      { key: 'marketingExpense', label: 'Marketing', type: 'money' },
      { key: 'honorariumExpense', label: 'Honorarium', type: 'money' },
      { key: 'bankFees', label: 'Bank fees', type: 'money' },
      { key: 'expenseOthers', label: 'Others', type: 'money' },
    ],
  },
]

export const budgetTotal = (d: FormData): number =>
  sum(['orgFunds', 'sponsorships', 'ieeeGrants', 'budgetOthers'].map((k) => num(d.fields[k])))
const inflowTotal = (d: FormData): number =>
  sum(['registrationFees', 'donations', 'inflowOthers'].map((k) => num(d.fields[k])))
const expenseTotal = (d: FormData): number =>
  sum(['venueExpense', 'logisticsExpense', 'foodExpense', 'marketingExpense', 'honorariumExpense', 'bankFees', 'expenseOthers'].map((k) => num(d.fields[k])))

/**
 * Change in net worth caused by one journal line:
 * debiting an Asset or Liability raises net worth, crediting one lowers it.
 * Matches the September 2026 sheet (e.g. 8,226 + 48,750 registration = 56,976).
 */
export function netWorthDelta(r: Row): number {
  const up = r.debitAccount === 'Asset' || r.debitAccount === 'Liability' ? num(r.debit) : 0
  const down = r.creditAccount === 'Asset' || r.creditAccount === 'Liability' ? num(r.credit) : 0
  return round2(up - down)
}

export function ledgerClosing(d: FormData): number {
  return sum([budgetTotal(d), ...(d.tables.ledger ?? []).map(netWorthDelta)])
}

const ledgerTable: TableDef = {
  key: 'ledger',
  title: 'Transactions',
  addLabel: 'Add transaction',
  note: 'Net worth starts from the budget total and moves with every debit or credit to an Asset or Liability account.',
  totals: ['debit', 'credit'],
  columns: [
    { key: 'date', label: 'Date', type: 'date', width: 1.1 },
    { key: 'ref', label: 'Reference no.', type: 'text', width: 1 },
    { key: 'description', label: 'Description', type: 'text', width: 2, required: true },
    { key: 'debitAccount', label: 'Debit account', type: 'select', options: ACCOUNT_CATEGORIES, width: 1 },
    { key: 'debitSub', label: 'Sub-debit account', type: 'text', suggestions: 'accounts', width: 1.2 },
    { key: 'debit', label: 'Debit', type: 'money', width: 1.1 },
    { key: 'creditAccount', label: 'Credit account', type: 'select', options: ACCOUNT_CATEGORIES, width: 1 },
    { key: 'creditSub', label: 'Sub-credit account', type: 'text', suggestions: 'accounts', width: 1.2 },
    { key: 'credit', label: 'Credit', type: 'money', width: 1.1 },
    {
      key: 'netWorth', label: 'Net worth', type: 'money', width: 1.2,
      compute: (_r, ctx) => sum([budgetTotal(ctx.data), ...ctx.rows.slice(0, ctx.index + 1).map(netWorthDelta)]),
    },
    { key: 'receipt', label: 'Receipt link', type: 'url', width: 1.2 },
    { key: 'note', label: 'Note', type: 'text', width: 1.2 },
  ],
}

const ledgerSummary = (d: FormData): SummaryLine[] => {
  const rows = d.tables.ledger ?? []
  const unbalanced = rows.filter((r) => round2(num(r.debit) - num(r.credit)) !== 0).length
  return [
    { label: 'Budget total (opening)', value: budgetTotal(d), money: true },
    { label: 'Cash inflow total', value: inflowTotal(d), money: true },
    { label: 'Overall expense total', value: expenseTotal(d), money: true },
    { label: 'Lines where debit ≠ credit', value: unbalanced },
    { label: 'Closing net worth', value: ledgerClosing(d), money: true, strong: true },
  ]
}

const itemSummary = (label: string) => (d: FormData): SummaryLine[] => [
  { label, value: sum((d.tables.items ?? []).map((r) => product(r.qty, r.unitPrice))), money: true, strong: true },
]

/* ------------------------------------------------------------------ */
/* The forms                                                            */
/* ------------------------------------------------------------------ */

export const FORMS: FormDef[] = [
  // ---------------- Bookkeeping ----------------
  {
    key: 'mft',
    name: 'Monthly Financial Transaction Form',
    short: 'Monthly Transactions',
    group: 'bookkeeping',
    owner: 'Finance',
    entryMode: 'multi',
    blurb: 'Month-by-month journal of every peso in and out. The latest month sets the current balance.',
    pdfTitle: 'MONTHLY FINANCIAL SHEET',
    headerSections: [
      { fields: [{ key: 'month', label: 'Month', type: 'month', required: true }] },
      ...budgetSections,
    ],
    tables: [ledgerTable],
    chain: financeChain,
    titleFrom: 'month',
    dateFrom: 'month',
    summary: ledgerSummary,
  },
  {
    key: 'eft',
    name: 'Event Financial Transaction Form',
    short: 'Event Transactions',
    group: 'bookkeeping',
    owner: 'Finance',
    entryMode: 'multi',
    blurb: 'Journal of transactions for one event, with its budget overview.',
    pdfTitle: 'EVENT FINANCIAL SHEET',
    headerSections: [
      {
        title: 'Event budget details',
        fields: [
          { key: 'eventName', label: 'Event', type: 'text', required: true, full: true },
          { key: 'startDate', label: 'Duration of event: from', type: 'date' },
          { key: 'endDate', label: 'to', type: 'date' },
          { key: 'f2fParticipants', label: 'Participants (face to face)', type: 'number' },
          { key: 'onlineParticipants', label: 'Participants (online)', type: 'number' },
        ],
      },
      ...budgetSections,
    ],
    tables: [ledgerTable],
    chain: financeChain,
    titleFrom: 'eventName',
    dateFrom: 'startDate',
    summary: (d) => [
      { label: 'Total participants', value: num(d.fields.f2fParticipants) + num(d.fields.onlineParticipants) },
      ...ledgerSummary(d),
    ],
  },
  {
    key: 'frf',
    name: 'Fundraising Event Form',
    short: 'Fund Raising',
    group: 'bookkeeping',
    owner: 'Finance',
    entryMode: 'multi',
    blurb: 'Income, sales, donations and expenses of a fundraising activity, with profit worked out.',
    pdfTitle: 'FUNDRAISING EVENT FORM',
    headerSections: [
      {
        fields: [
          { key: 'activityTitle', label: 'Title of fundraising event', type: 'text', required: true, full: true },
          { key: 'activityDate', label: 'Fundraising event date', type: 'date', required: true },
          { key: 'fundraisingType', label: 'Type of fundraising event', type: 'text' },
          { key: 'beneficiary', label: 'Beneficiary (if applicable)', type: 'text' },
          { key: 'purpose', label: 'Purpose of the activity', type: 'textarea', full: true },
          { key: 'description', label: 'Brief description', type: 'textarea', full: true },
        ],
      },
    ],
    tables: [
      {
        key: 'cashSponsors', title: 'I-A. Sponsorships in the form of cash', addLabel: 'Add sponsor', totals: ['amount'],
        columns: [
          { key: 'name', label: 'Company / person name', type: 'text', width: 2, required: true },
          { key: 'amount', label: 'Amount of cash given', type: 'money', width: 1 },
        ],
      },
      {
        key: 'dealSponsors', title: 'I-B. Sponsorships in the form of deals', addLabel: 'Add deal', totals: ['value'],
        columns: [
          { key: 'name', label: 'Company / person name', type: 'text', width: 1.6, required: true },
          { key: 'deal', label: 'Deal received', type: 'text', width: 1.6 },
          { key: 'value', label: 'Amount of deals given', type: 'money', width: 1 },
        ],
      },
      {
        key: 'sales', title: 'II. Sales', addLabel: 'Add item', totals: ['qty', 'total'],
        columns: [
          { key: 'item', label: 'Item', type: 'text', width: 2, required: true },
          { key: 'price', label: 'Price per item', type: 'money', width: 1 },
          { key: 'qty', label: 'Total quantity sold', type: 'number', width: 1 },
          { key: 'total', label: 'Total amount sold', type: 'money', width: 1, compute: (r) => product(r.price, r.qty) },
        ],
      },
      {
        key: 'donations', title: 'III. Donations', addLabel: 'Add donation', totals: ['amount'],
        columns: [
          { key: 'donor', label: 'Donor', type: 'text', width: 2 },
          { key: 'amount', label: 'Amount of donation received', type: 'money', width: 1 },
        ],
      },
      {
        key: 'expenses', title: 'IV. Expenses', addLabel: 'Add expense', totals: ['amount'],
        columns: [
          { key: 'item', label: 'Item', type: 'text', width: 2, required: true },
          { key: 'qty', label: 'Quantity', type: 'number', width: 0.8 },
          { key: 'amount', label: 'Amount', type: 'money', width: 1 },
          { key: 'orNumber', label: 'Official receipt no.', type: 'text', width: 1.2 },
        ],
      },
    ],
    chain: financeChain,
    titleFrom: 'activityTitle',
    dateFrom: 'activityDate',
    summary: (d) => {
      const cash = sum((d.tables.cashSponsors ?? []).map((r) => num(r.amount)))
      const sales = sum((d.tables.sales ?? []).map((r) => product(r.price, r.qty)))
      const donations = sum((d.tables.donations ?? []).map((r) => num(r.amount)))
      const deals = sum((d.tables.dealSponsors ?? []).map((r) => num(r.value)))
      const expenses = sum((d.tables.expenses ?? []).map((r) => num(r.amount)))
      const incomeCash = sum([cash, sales, donations])
      return [
        { label: 'V. Total income from cash (sponsors + sales + donations)', value: incomeCash, money: true },
        { label: 'Total expenses', value: expenses, money: true },
        { label: 'Total profit from cash (income − expenses)', value: round2(incomeCash - expenses), money: true, strong: true },
        { label: 'Total income from deals (sponsor deals)', value: deals, money: true },
        { label: 'Total profit from deals (income − expenses)', value: round2(deals - expenses), money: true },
      ]
    },
  },

  // ---------------- Pre-acts ----------------
  {
    key: 'epf',
    name: 'Equipment Procurement Form',
    short: 'Equipment Procurement',
    group: 'pre',
    owner: 'Finance',
    entryMode: 'multi',
    blurb: 'Equipment to buy that is not tied to one event, with a justification.',
    pdfTitle: 'IEEE IES-IPS EQUIPMENT PROCUREMENT FORM',
    headerSections: [{ fields: [{ key: 'creationDate', label: 'Date of creation', type: 'date', required: true }] }],
    tables: [
      {
        key: 'items', title: 'Equipment', numbered: true, addLabel: 'Add equipment', totals: ['amount'],
        columns: [{ ...particulars, label: 'Particulars (equipment name)' }, establishment, qty, unitPrice, amount],
      },
    ],
    footer: [{ key: 'justification', label: 'Justification', type: 'textarea', placeholder: 'Why are these equipment being bought?', full: true, required: true }],
    chain: financeChain,
    titleFrom: 'creationDate',
    dateFrom: 'creationDate',
    summary: itemSummary('Total expense'),
  },
  {
    key: 'bt',
    name: 'Bank Transfer',
    short: 'Bank Transfer',
    group: 'pre',
    owner: 'Finance',
    entryMode: 'single',
    blurb: 'One transfer between the payor and payee accounts, backed by an official receipt.',
    pdfTitle: 'BANK TRANSFER',
    headerSections: [
      { fields: [{ key: 'transferDate', label: 'Date', type: 'date', required: true }, { key: 'amount', label: 'Amount', type: 'money', required: true }] },
      {
        title: 'Payor',
        fields: [
          { key: 'payorName', label: 'Account name', type: 'text', required: true, full: true },
          { key: 'payorNumber', label: 'Account number', type: 'text', placeholder: 'Digits only', required: true, full: true },
          { key: 'payorDescription', label: 'Description / purpose / remarks', type: 'textarea', full: true,
            placeholder: 'BOOK TRANSFER of expenses incurred [EVENT NAME] to be held on / held last [DATE]' },
        ],
      },
      {
        title: 'Payee',
        fields: [
          { key: 'payeeName', label: 'Account name', type: 'text', required: true, full: true },
          { key: 'payeeNumber', label: 'Account number', type: 'text', placeholder: 'Digits only', required: true, full: true },
          { key: 'payeeDescription', label: 'Description', type: 'textarea', full: true },
        ],
      },
    ],
    tables: [],
    chain: financeChain,
    checklist: ['BT form', 'Official receipt (OR)', PPR, EMAIL],
    steps: [
      'Get the OR.',
      'Fill up the BT form.',
      'Compile the BT form, OR and PPR sections.',
      'Submit to your assigned co-head for checking.',
      'Once cleared, email the Head of Finance using the email template.',
      'Once signed by the Head of Finance, forward the email to the President.',
      'Once signed, compile the documents and email thread in the order listed in the contents.',
    ],
    titleFrom: 'payeeName',
    dateFrom: 'transferDate',
    summary: (d) => [{ label: 'Amount', value: num(d.fields.amount), money: true, strong: true }],
  },
  {
    key: 'love',
    name: 'List of Viable Expenses',
    short: 'LoVE',
    group: 'pre',
    owner: 'Finance',
    entryMode: 'multi',
    blurb: 'Every expected expense for an event, built from the quotations of each committee.',
    pdfTitle: 'IEEE IES-IPS LIST OF VIABLE EXPENSES',
    headerSections: [
      {
        fields: [
          activityTitle,
          { ...activityDate, label: 'Date of activity' },
          { key: 'currency', label: 'Type of currency', type: 'select', options: ['PHP', 'USD'], defaultValue: 'PHP' },
        ],
      },
    ],
    tables: [
      {
        key: 'items', title: 'Summary of expenses', numbered: true, addLabel: 'Add expense', totals: ['amount'],
        columns: [
          particulars,
          { key: 'expenseType', label: 'Expense type', type: 'select', options: EXPENSE_TYPES, width: 1.4, required: true },
          establishment, qty, unitPrice, amount,
        ],
      },
      {
        key: 'footnotes', title: 'Footnotes', numbered: true, addLabel: 'Add footnote',
        columns: [{ key: 'text', label: 'Participant fee / note', type: 'text', width: 4 }],
      },
    ],
    chain: financeChain,
    checklist: ['LoVE form', 'Quotation of items', PPR, EMAIL],
    steps: [
      'Get the quotation of items needed from the committees (Events, and the LOV from HR).',
      'Get Sections 1 & 2 of the PPR from the Events committee.',
      'Fill out the LoVE form using the data retrieved.',
      'Compile the LoVE form, quotations and PPR sections.',
      'Submit to your assigned co-head for checking.',
      'Once cleared, email the Head of Finance using the email template.',
      'Once signed by the Head of Finance, forward the email to the President.',
      'Once signed, compile the documents and email thread in the order listed in the contents.',
    ],
    titleFrom: 'activityTitle',
    dateFrom: 'activityDate',
    currencyField: 'currency',
    summary: itemSummary('Total viable expenses'),
  },

  // ---------------- Post-acts ----------------
  {
    key: 'loe',
    name: 'List of Expenses',
    short: 'LOE',
    group: 'post',
    owner: 'Finance',
    entryMode: 'multi',
    blurb: 'What an event actually spent, backed by official receipts and signed AoAs.',
    pdfTitle: 'IEEE IES-IPS LIST OF EXPENSES',
    headerSections: [
      {
        fields: [
          activityTitle,
          { ...activityDate, label: 'Date of activity' },
          { key: 'receiptsUrl', label: 'ORs / signed AoA / speaker credentials (Drive link)', type: 'url', full: true },
        ],
      },
    ],
    tables: [
      {
        key: 'items', title: 'Summary of expenses', numbered: true, addLabel: 'Add expense', totals: ['amount'],
        columns: [
          particulars,
          { key: 'expenseType', label: 'Expense type', type: 'select', options: EXPENSE_TYPES, width: 1.4, required: true },
          establishment, qty, unitPrice, amount,
        ],
      },
      {
        key: 'footnotes', title: 'Footnotes', numbered: true, addLabel: 'Add footnote',
        columns: [{ key: 'text', label: 'Note', type: 'text', width: 4 }],
      },
    ],
    chain: financeChain,
    checklist: ['LOE form', 'OR / signed AoA / speaker credentials', PPR, EMAIL],
    steps: [
      'Get the official receipts of items used and the acknowledgement of allowances from the committees (Events and HR).',
      'Get Sections 1 & 2 of the PPR from the Events committee.',
      'Fill out the LOE form using the data retrieved.',
      'Compile the LOE form, receipts and PPR sections.',
      'Submit to your assigned co-head for checking.',
      'Once cleared, email the Head of Finance using the email template.',
      'Once signed by the Head of Finance, forward the email to the President.',
      'Once signed, compile the documents and email thread in the order listed in the contents.',
    ],
    titleFrom: 'activityTitle',
    dateFrom: 'activityDate',
    summary: itemSummary('Total expenses'),
  },
  {
    key: 'drf',
    name: 'Deposit Report Form',
    short: 'Deposit Report',
    group: 'post',
    owner: 'Finance',
    entryMode: 'multi',
    blurb: 'Registration fees collected for an event, by rate.',
    pdfTitle: 'DEPOSIT REPORT FORM',
    viewers: ['Events'],
    headerSections: [
      {
        title: 'Event details',
        fields: [
          activityTitle,
          activityDate,
          { key: 'time', label: 'Time', type: 'text', placeholder: 'e.g. 10:00 AM – 2:00 PM' },
          { key: 'venue', label: 'Venue', type: 'text' },
          { key: 'location', label: 'Location', type: 'text' },
          { key: 'paymentScheme', label: 'Payment scheme', type: 'text', placeholder: 'Mode of payment, e.g. GCash' },
        ],
      },
      {
        title: 'Registration links',
        fields: [
          { key: 'preRegLink', label: 'Pre-registration', type: 'url' },
          { key: 'regFormLink', label: 'Registration form', type: 'url' },
          { key: 'galsFormLink', label: 'Gals form', type: 'url' },
          { key: 'auditSheets', label: 'Audit sheets (Drive link to proof of payments)', type: 'url', full: true },
        ],
      },
      { title: 'Contacts', fields: contactBlock },
    ],
    tables: [
      {
        key: 'rates', title: 'Rate entries', addLabel: 'Add rate', totals: ['participants', 'received'],
        columns: [
          { key: 'rateType', label: 'Type of rate', type: 'text', suggestions: RATE_SUGGESTIONS, width: 1.6, required: true },
          { key: 'fee', label: 'Fee per participant', type: 'money', width: 1 },
          { key: 'participants', label: 'Number of participants', type: 'number', width: 1 },
          { key: 'received', label: 'Fee received', type: 'money', width: 1.1, compute: (r) => product(r.fee, r.participants) },
        ],
      },
    ],
    chain: drfChain,
    checklist: ['DRF form', PPR, EMAIL],
    steps: [
      'Get the registration details from the Events committee.',
      'Compile the DRF and PPR sections.',
      'Submit to your assigned co-head for checking.',
      'Once cleared, send for the Head of Events’ signature.',
      'Once signed, forward the email to the President.',
      'Once signed, compile the documents and email thread in the order listed in the contents.',
    ],
    titleFrom: 'activityTitle',
    dateFrom: 'activityDate',
    summary: (d) => {
      const rows = d.tables.rates ?? []
      return [
        { label: 'Total number of participants', value: sum(rows.map((r) => num(r.participants))) },
        { label: 'Total fee received', value: sum(rows.map((r) => product(r.fee, r.participants))), money: true, strong: true },
      ]
    },
  },
  {
    key: 'vr',
    name: 'Volunteer Reimbursement Form',
    short: 'Reimbursement',
    group: 'post',
    owner: 'Finance',
    entryMode: 'multi',
    blurb: 'Pays a volunteer back for items bought for an event.',
    pdfTitle: 'VOLUNTEER REIMBURSEMENT FORM',
    headerSections: [
      {
        title: 'Event details',
        fields: [
          activityTitle,
          activityDate,
          { key: 'time', label: 'Time', type: 'text', placeholder: 'e.g. 10:00 AM – 2:00 PM' },
          { key: 'venue', label: 'Venue', type: 'text' },
          { key: 'paymentScheme', label: 'Payment scheme', type: 'text', placeholder: 'Mode of payment' },
        ],
      },
      { title: 'Contacts', fields: contactBlock },
      {
        title: 'Supporting documents',
        fields: [
          { key: 'auditSheets', label: 'Audit sheets (Drive link: valid ID with original receipt)', type: 'url', full: true },
          { key: 'loveRef', label: 'LoVE form in this app', type: 'formRef', formRef: 'love' },
          { key: 'loveUrl', label: 'or LoVE form link', type: 'url' },
        ],
      },
      {
        title: 'Volunteer',
        fields: [
          { key: 'volunteerName', label: 'Volunteer’s name', type: 'text', required: true },
          { key: 'idNumber', label: 'ID number', type: 'text' },
          { key: 'volunteerEmail', label: 'Email address', type: 'email' },
        ],
      },
    ],
    tables: [
      { key: 'items', title: 'Items bought', numbered: true, addLabel: 'Add item', totals: ['amount'], columns: [particulars, establishment, qty, unitPrice, amount] },
    ],
    chain: financeChain,
    checklist: ['OR next to a valid ID picture', 'Signed LoVE form', 'Proof of reimbursement (from Finance)', EMAIL],
    steps: [
      'Take one picture of the item bought, the OR and a valid ID.',
      'Compile the picture and the signed LoVE form.',
      'Submit to your assigned co-head for checking.',
      'Once cleared, email the Head of Finance using the email template.',
      'The Head of Finance reimburses it and attaches the proof of reimbursement.',
      'Once signed by the Head of Finance, forward the email to the President.',
      'Once signed, compile the documents and email thread in the order listed in the contents.',
    ],
    titleFrom: 'volunteerName',
    dateFrom: 'activityDate',
    summary: itemSummary('Total expense'),
  },
  {
    key: 'aoa',
    name: 'Acknowledgement of Allowance',
    short: 'AoA',
    group: 'post',
    owner: 'Finance',
    entryMode: 'multi',
    blurb: 'Volunteers confirm they received their allowance. Print, have it signed, then attach the scan.',
    pdfTitle: 'ACKNOWLEDGEMENT OF ALLOWANCE',
    headerSections: [
      {
        fields: [
          activityTitle,
          activityDate,
          { key: 'lovRef', label: 'List of Volunteers (LOV) in this app', type: 'formRef', formRef: 'lov', help: 'Use “Import from LOV” to copy the names and positions.' },
          { key: 'signedScanUrl', label: 'Scanned signed AoA (Drive link)', type: 'url' },
        ],
      },
    ],
    tables: [
      {
        key: 'volunteers', title: 'Volunteers', numbered: true, addLabel: 'Add volunteer', totals: ['allowance'],
        columns: [
          { key: 'name', label: 'Name', type: 'text', width: 1.8, required: true },
          { key: 'position', label: 'Position', type: 'text', width: 1.4 },
          { key: 'gcash', label: 'GCash number', type: 'text', width: 1.2 },
          { key: 'allowance', label: 'Allowance', type: 'money', width: 1 },
          { key: 'receivedOn', label: 'Date received', type: 'date', width: 1.1 },
        ],
      },
    ],
    chain: financeChain,
    checklist: ['AoA form (signed)', PPR, EMAIL],
    steps: [
      'Get the LOV and fill out the position and name portion.',
      'Print out the sheets.',
      'Have volunteers sign the sheet when they receive their allowances.',
      'Scan or take a picture of the signed form.',
      'Get Sections 1 & 2 of the PPR.',
      'Compile the signed form and PPR sections.',
      'Submit to your assigned co-head for checking.',
      'Once cleared, email the Head of Finance using the email template.',
      'Once signed by the Head of Finance, forward the email to the President.',
      'Once signed, compile the documents and email thread in the order listed in the contents.',
    ],
    titleFrom: 'activityTitle',
    dateFrom: 'activityDate',
    summary: (d) => [
      { label: 'Volunteers', value: (d.tables.volunteers ?? []).length },
      { label: 'Total allowance', value: sum((d.tables.volunteers ?? []).map((r) => num(r.allowance))), money: true, strong: true },
    ],
  },

  // ---------------- HR ----------------
  {
    key: 'lov',
    name: 'List of Volunteers',
    short: 'LOV',
    group: 'hr',
    owner: 'HR',
    entryMode: 'multi',
    blurb: 'HR’s list of volunteers for an event, used to work out allowances.',
    pdfTitle: 'LIST OF VOLUNTEERS',
    viewers: ['Finance'],
    headerSections: [{ fields: [activityTitle, activityDate] }],
    tables: [
      {
        key: 'volunteers', title: 'Volunteers', numbered: true, addLabel: 'Add volunteer', totals: ['allowance'],
        columns: [
          { key: 'name', label: 'Name', type: 'text', width: 1.8, required: true },
          { key: 'position', label: 'Position', type: 'text', width: 1.4 },
          { key: 'gcash', label: 'GCash number', type: 'text', width: 1.2 },
          { key: 'allowance', label: 'Allowance', type: 'money', width: 1 },
        ],
      },
    ],
    chain: hrChain,
    checklist: ['LOV form', PPR, EMAIL],
    steps: [
      'Get Sections 1 & 2 of the PPR from the Events committee.',
      'Fill out the LOV form.',
      'Compile the LOV form and PPR sections.',
      'Submit to your assigned co-head for checking.',
      'Once cleared, email the Head of HR using the email template.',
      'Once signed by the Head of HR, forward the email to the President.',
      'Once signed, compile the documents and email thread in the order listed in the contents.',
    ],
    titleFrom: 'activityTitle',
    dateFrom: 'activityDate',
    summary: (d) => [
      { label: 'Volunteers', value: (d.tables.volunteers ?? []).length },
      { label: 'Total allowance', value: sum((d.tables.volunteers ?? []).map((r) => num(r.allowance))), money: true, strong: true },
    ],
  },
]

/** Plain-language sign-off order, e.g. "a Co-Head check, then the Head of Finance, then the President". */
export function describeChain(def: FormDef): string {
  return def.chain.map((s) => (s.role === 'cohead' ? `a ${s.label}` : `the ${s.label}`)).join(', then ')
}

export const FORM_MAP = Object.fromEntries(FORMS.map((f) => [f.key, f])) as Record<FormType, FormDef>
export const isFormType = (k: string): k is FormType => k in FORM_MAP

export const FORM_GROUP_ORDER: FormGroup[] = ['bookkeeping', 'pre', 'post', 'hr']

/** Value of a computed or stored cell. */
export function cellValue(col: ColumnDef, row: Row, ctx: ComputeCtx): number | string {
  if (col.compute) return col.compute(row, ctx)
  const v = row[col.key]
  return v ?? ''
}

/** Footer totals for one table, computed from base values. */
export function tableTotals(def: TableDef, data: FormData): Record<string, number> {
  const rows = data.tables[def.key] ?? []
  const out: Record<string, number> = {}
  for (const key of def.totals ?? []) {
    const col = def.columns.find((c) => c.key === key)
    if (!col) continue
    out[key] = sum(rows.map((r, index) => num(cellValue(col, r, { rows, index, data }))))
  }
  return out
}

/** The form's display title, derived from its header. */
export function deriveTitle(def: FormDef, data: FormData): string {
  const v = String(data.fields[def.titleFrom] ?? '').trim()
  if (!v) return `Untitled ${def.short}`
  if (def.key === 'mft') {
    const [y, m] = v.split('-').map(Number)
    if (y && m) return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-PH', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  }
  if (def.key === 'epf') {
    const d = new Date(`${v}T00:00:00Z`)
    return `Equipment procurement, ${Number.isNaN(d.getTime()) ? v : d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}`
  }
  if (def.key === 'vr') return `Reimbursement for ${v}`
  if (def.key === 'bt') return `Transfer to ${v}`
  return v
}

/** Missing required fields/cells, used before submitting for approval. */
export function validate(def: FormDef, data: FormData): string[] {
  const problems: string[] = []
  const fields = [...def.headerSections.flatMap((s) => s.fields), ...(def.footer ?? [])]
  for (const f of fields) {
    if (!f.required) continue
    const v = data.fields[f.key]
    if (v === undefined || v === null || String(v).trim() === '') problems.push(`${f.label} is required`)
  }
  def.tables.forEach((t, ti) => {
    const rows = data.tables[t.key] ?? []
    if (ti === 0 && def.entryMode === 'multi' && rows.length === 0) problems.push(`Add at least one entry to “${t.title}”`)
    rows.forEach((r, i) => {
      for (const c of t.columns) {
        if (c.required && !c.compute && String(r[c.key] ?? '').trim() === '') problems.push(`${t.title}, row ${i + 1}: ${c.label} is empty`)
      }
    })
  })
  return problems
}

/** Whether a form has any content yet (moves "To be Filled" → "Ongoing"). Defaults don't count. */
export function hasContent(def: FormDef, data: FormData): boolean {
  const defaults = new Map(def.headerSections.flatMap((s) => s.fields).map((f) => [f.key, f.defaultValue]))
  const anyField = Object.entries(data.fields).some(([k, v]) => {
    if (Array.isArray(v)) return v.some((x) => String(x).trim())
    const t = String(v ?? '').trim()
    return t !== '' && t !== (defaults.get(k) ?? '')
  })
  const anyRow = Object.values(data.tables).some((rows) => rows.length > 0)
  return anyField || anyRow
}
