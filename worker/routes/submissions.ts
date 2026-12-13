// Inputs committees send to Finance (participant lists, quotations, equipment requests, ...).

import { Hono } from 'hono'
import { rowId, type Row } from '../../shared/compute'
import { FORM_MAP, deriveTitle } from '../../shared/forms'
import { canCreateForm, canSeeAllSubmissions } from '../../shared/permissions'
import { SUBMISSION_MAP, SUBMISSION_STATUSES, type SubmissionStatus } from '../../shared/submissions'
import type { SubmissionRecord } from '../../shared/types'
import { HttpError, nowIso, type AppEnv, type AuthedUser } from '../env'

const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

interface SubRow extends Omit<SubmissionRecord, 'data'> {
  data: string
}

const SELECT = `SELECT s.*, e.name AS event_name, u.name AS created_by_name FROM submissions s
  LEFT JOIN events e ON e.id = s.event_id LEFT JOIN users u ON u.id = s.created_by`

const toRecord = (r: SubRow): SubmissionRecord => {
  let data: SubmissionRecord['data'] = { fields: {}, items: [] }
  try {
    const d = JSON.parse(r.data || '{}')
    data = { fields: d.fields ?? {}, items: Array.isArray(d.items) ? d.items : [] }
  } catch { /* keep empty */ }
  return { ...r, data }
}

function cleanData(kindKey: string, raw: unknown): SubmissionRecord['data'] {
  const kind = SUBMISSION_MAP[kindKey]
  const src = (raw ?? {}) as { fields?: Record<string, unknown>; items?: Record<string, unknown>[] }
  const fields: Record<string, unknown> = {}
  for (const f of kind.fields) if (src.fields?.[f.key] !== undefined) fields[f.key] = text(String(src.fields[f.key]), 2000)
  const items: Row[] = kind.hasItems && Array.isArray(src.items)
    ? src.items.slice(0, 300).map((it) => ({
        _id: typeof it._id === 'string' ? it._id.slice(0, 40) : rowId(),
        particulars: text(it.particulars),
        establishment: text(it.establishment),
        qty: text(String(it.qty ?? ''), 20),
        unitPrice: text(String(it.unitPrice ?? ''), 20),
      }))
    : []
  return { fields, items }
}

async function load(db: D1Database, u: AuthedUser, id: number) {
  const r = await db.prepare(`${SELECT} WHERE s.id = ?`).bind(id).first<SubRow>()
  if (!r) throw new HttpError(404, 'No such submission.')
  if (!canSeeAllSubmissions(u) && r.committee !== u.committee) throw new HttpError(403, 'That submission belongs to another committee.')
  return r
}

export const submissions = new Hono<AppEnv>()

submissions.get('/', async (c) => {
  const u = c.get('user')
  const all = canSeeAllSubmissions(u)
  const { results } = await (all
    ? c.env.DB.prepare(`${SELECT} ORDER BY s.updated_at DESC LIMIT 500`)
    : c.env.DB.prepare(`${SELECT} WHERE s.committee = ? ORDER BY s.updated_at DESC LIMIT 500`).bind(u.committee)
  ).all<SubRow>()
  return c.json(results.map(toRecord))
})

submissions.post('/', async (c) => {
  const u = c.get('user')
  const b = await c.req.json<Record<string, unknown>>()
  const kind = SUBMISSION_MAP[String(b.kind)]
  if (!kind) throw new HttpError(400, 'Unknown submission type.')
  if (kind.committee !== u.committee && !u.is_admin) throw new HttpError(403, `Only ${kind.committee} sends “${kind.name}”.`)
  const title = text(b.title) || kind.name
  const drive = text(b.drive_url, 1000)
  if (drive && !/^https?:\/\//i.test(drive)) throw new HttpError(400, 'The Drive link must start with https://')
  const res = await c.env.DB.prepare(
    'INSERT INTO submissions (committee, kind, event_id, title, drive_url, notes, data, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id',
  ).bind(kind.committee, kind.key, b.event_id ? Number(b.event_id) : null, title, drive, text(b.notes, 2000), JSON.stringify(cleanData(kind.key, b.data)), u.id)
    .first<{ id: number }>()
  return c.json({ id: res!.id }, 201)
})

submissions.patch('/:id', async (c) => {
  const u = c.get('user')
  const r = await load(c.env.DB, u, Number(c.req.param('id')))
  const b = await c.req.json<Record<string, unknown>>()
  const isOwner = r.committee === u.committee || u.is_admin
  const isFinance = canSeeAllSubmissions(u)

  const sets: string[] = []
  const vals: (string | number | null)[] = []
  const contentKeys = ['title', 'drive_url', 'notes', 'data', 'event_id']
  if (contentKeys.some((k) => b[k] !== undefined)) {
    if (!isOwner) throw new HttpError(403, 'Only the sending committee can change the contents.')
    if (!['Submitted', 'Needs changes'].includes(r.status)) throw new HttpError(423, 'Finance has already taken this submission.')
    const drive = b.drive_url !== undefined ? text(b.drive_url, 1000) : r.drive_url
    if (drive && !/^https?:\/\//i.test(drive)) throw new HttpError(400, 'The Drive link must start with https://')
    sets.push('title = ?', 'drive_url = ?', 'notes = ?', 'data = ?', 'event_id = ?')
    vals.push(
      b.title !== undefined ? text(b.title) || r.title : r.title,
      drive,
      b.notes !== undefined ? text(b.notes, 2000) : r.notes,
      b.data !== undefined ? JSON.stringify(cleanData(r.kind, b.data)) : r.data,
      b.event_id !== undefined ? (b.event_id ? Number(b.event_id) : null) : r.event_id,
    )
    if (r.status === 'Needs changes') sets.push(`status = 'Submitted'`)
  }
  if (b.status !== undefined || b.remarks !== undefined) {
    if (!isFinance) throw new HttpError(403, 'Only Finance updates the status of a submission.')
    if (b.status !== undefined) {
      if (!SUBMISSION_STATUSES.includes(b.status as SubmissionStatus)) throw new HttpError(400, 'Unknown status.')
      sets.push('status = ?', 'handled_by = ?')
      vals.push(String(b.status), u.id)
    }
    if (b.remarks !== undefined) { sets.push('remarks = ?'); vals.push(text(b.remarks, 2000)) }
  }
  if (!sets.length) return c.json(toRecord(r))
  sets.push('updated_at = ?')
  vals.push(nowIso())
  await c.env.DB.prepare(`UPDATE submissions SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, r.id).run()
  return c.json(toRecord(await load(c.env.DB, u, r.id)))
})

submissions.delete('/:id', async (c) => {
  const u = c.get('user')
  const r = await load(c.env.DB, u, Number(c.req.param('id')))
  if (!(u.is_admin || (r.created_by === u.id && r.status === 'Submitted'))) throw new HttpError(403, 'Only the sender can withdraw it, before Finance takes it.')
  await c.env.DB.prepare('DELETE FROM submissions WHERE id = ?').bind(r.id).run()
  return c.json({ ok: true })
})

/** Finance turns a quotation-style submission into a draft form with the same items. */
submissions.post('/:id/start-form', async (c) => {
  const u = c.get('user')
  const r = toRecord(await load(c.env.DB, u, Number(c.req.param('id'))))
  const kind = SUBMISSION_MAP[r.kind]
  if (!kind?.startsForm) throw new HttpError(400, 'This kind of submission doesn’t start a form.')
  const def = FORM_MAP[kind.startsForm]
  if (!canCreateForm(u, def)) throw new HttpError(403, `Only ${def.owner} can start a ${def.short}.`)
  const rows: Row[] = r.data.items.map((it) => ({
    _id: rowId(), particulars: it.particulars ?? '', establishment: it.establishment ?? '', qty: it.qty ?? '', unitPrice: it.unitPrice ?? '',
    ...(def.key === 'love' || def.key === 'loe' ? { expenseType: '' } : {}),
  }))
  const fields: Record<string, unknown> = {}
  if (def.key === 'love') fields.currency = 'PHP'
  if (r.event_name && (def.key === 'love' || def.key === 'loe')) fields.activityTitle = r.event_name
  if (def.key === 'epf') {
    fields.creationDate = new Date().toISOString().slice(0, 10)
    if (r.data.fields.justification) fields.justification = r.data.fields.justification
  }
  const data = { fields, tables: { items: rows } }
  const res = await c.env.DB.prepare(
    `INSERT INTO forms (type, event_id, title, status, data, assignee_id, filled_by_id, created_by) VALUES (?, ?, ?, 'Ongoing', ?, ?, ?, ?) RETURNING id`,
  ).bind(def.key, r.event_id, deriveTitle(def, data), JSON.stringify(data), u.id, u.id, u.id).first<{ id: number }>()
  await c.env.DB.prepare(
    'INSERT INTO form_history (form_id, user_id, user_name, action, summary, snapshot) VALUES (?, ?, ?, ?, ?, ?)',
  ).bind(res!.id, u.id, u.name, 'Created', `Started from ${r.committee} submission “${r.title}” (${rows.length} items)`, JSON.stringify({ data })).run()
  await c.env.DB.prepare(`UPDATE submissions SET status = 'Used', linked_form_id = ?, handled_by = ?, updated_at = ? WHERE id = ?`)
    .bind(res!.id, u.id, nowIso(), r.id).run()
  return c.json({ form_id: res!.id }, 201)
})
