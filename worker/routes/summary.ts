// Dashboard numbers: current balance, counts per form and member, and the signed-in person's queue.

import { Hono } from 'hono'
import { FORM_MAP, ledgerClosing } from '../../shared/forms'
import { STATUSES, type Status } from '../../shared/org'
import { canActOnStep, canSeeAllSubmissions, visibleFormTypes } from '../../shared/permissions'
import type { SummaryCounts, SummaryResponse } from '../../shared/types'
import type { AppEnv } from '../env'
import { parseData } from '../formdata'
import { FORM_SELECT, toListItem, type FormRow } from './forms'

const zero = (): Record<Status, number> => Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>

export const summary = new Hono<AppEnv>()

summary.get('/', async (c) => {
  const u = c.get('user')
  const types = visibleFormTypes(u)

  // Current balance = closing net worth of the most recent Monthly Financial Transaction Form.
  const { results: months } = await c.env.DB.prepare(
    `SELECT id, data FROM forms WHERE type = 'mft' AND deleted_at IS NULL`,
  ).all<{ id: number; data: string }>()
  let balance: SummaryResponse['balance'] = null
  for (const m of months) {
    const d = parseData(m.data)
    const month = String(d.fields.month ?? '')
    if (!month) continue
    if (!balance || month > (balance.month ?? '')) balance = { value: ledgerClosing(d), month, form_id: m.id }
  }

  const rows: FormRow[] = types.length
    ? (await c.env.DB.prepare(`${FORM_SELECT} WHERE f.deleted_at IS NULL AND f.type IN (${types.map(() => '?').join(',')})`)
        .bind(...types).all<FormRow>()).results
    : []

  const counts: SummaryCounts[] = types.map((type) => {
    const mine = rows.filter((r) => r.type === type)
    const byStatus = zero()
    const people = new Map<string, SummaryCounts['byAssignee'][number]>()
    for (const r of mine) {
      byStatus[r.status]++
      const key = String(r.assignee_id ?? 'none')
      if (!people.has(key)) people.set(key, { assignee_id: r.assignee_id, name: r.assignee_name ?? 'Unassigned', byStatus: zero(), total: 0 })
      const p = people.get(key)!
      p.byStatus[r.status]++
      p.total++
    }
    return { type, byStatus, byAssignee: [...people.values()].sort((a, b) => a.name.localeCompare(b.name)), total: mine.length }
  })

  // Forms waiting on a step this person can sign (excluding their own Co-Head check).
  const waiting = rows.filter((r) => r.status === 'For Approval')
  const myQueue = []
  for (const r of waiting) {
    const step = FORM_MAP[r.type].chain[r.step - 1]
    if (!step || !canActOnStep(u, step)) continue
    if (step.role === 'cohead') {
      const submit = await c.env.DB.prepare(
        `SELECT user_id FROM form_signoffs WHERE form_id = ? AND action = 'submit' AND superseded = 0 ORDER BY id DESC LIMIT 1`,
      ).bind(r.id).first<{ user_id: number }>()
      if (submit?.user_id === u.id) continue
    }
    myQueue.push(toListItem(r))
  }

  let pendingSubmissions = 0
  if (canSeeAllSubmissions(u)) {
    const p = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM submissions WHERE status = 'Submitted'`).first<{ n: number }>()
    pendingSubmissions = p?.n ?? 0
  }

  const res: SummaryResponse = { balance, counts, myQueue, pendingSubmissions }
  return c.json(res)
})
