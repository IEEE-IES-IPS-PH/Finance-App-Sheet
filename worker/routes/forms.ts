// Forms: create, fill, sign off, send back, override status, history.

import { Hono } from 'hono'
import { FORM_MAP, hasContent, isFormType, validate, deriveTitle, type FormType } from '../../shared/forms'
import { STATUSES, type Status } from '../../shared/org'
import {
  canApproveNow, canCreateForm, canDeleteForm, canEditForm, canOverrideStatus, canViewForm, visibleFormTypes,
} from '../../shared/permissions'
import type { FormListItem, FormRecord, HistoryEntry, Signoff } from '../../shared/types'
import { HttpError, nowIso, type AppEnv, type AuthedUser } from '../env'
import { describeChanges, parseData, sanitizeData } from '../formdata'

export interface FormRow {
  id: number
  type: FormType
  event_id: number | null
  title: string
  status: Status
  step: number
  data: string
  checklist: string
  assignee_id: number | null
  filled_by_id: number | null
  created_by: number | null
  drive_url: string
  revision_note: string
  version: number
  submitted_at: string | null
  approved_at: string | null
  created_at: string
  updated_at: string
  event_name: string | null
  assignee_name: string | null
  filled_by_name: string | null
}

export const FORM_SELECT = `SELECT f.*, e.name AS event_name, a.name AS assignee_name, fb.name AS filled_by_name
  FROM forms f
  LEFT JOIN events e ON e.id = f.event_id
  LEFT JOIN users a ON a.id = f.assignee_id
  LEFT JOIN users fb ON fb.id = f.filled_by_id`

export function toListItem(r: FormRow): FormListItem {
  const def = FORM_MAP[r.type]
  const data = parseData(r.data)
  const headline = def.summary?.(data).find((l) => l.strong)
  return {
    id: r.id,
    type: r.type,
    title: r.title,
    status: r.status,
    step: r.step,
    event_id: r.event_id,
    event_name: r.event_name,
    assignee_id: r.assignee_id,
    assignee_name: r.assignee_name,
    filled_by_id: r.filled_by_id,
    filled_by_name: r.filled_by_name,
    drive_url: r.drive_url,
    submitted_at: r.submitted_at,
    approved_at: r.approved_at,
    updated_at: r.updated_at,
    created_at: r.created_at,
    waiting_on: r.status === 'For Approval' ? (def.chain[r.step - 1]?.label ?? null) : null,
    total: headline ? headline.value : null,
    date: def.dateFrom ? String(data.fields[def.dateFrom] ?? '') || null : null,
  }
}

async function loadForm(c: { env: AppEnv['Bindings'] }, id: number): Promise<FormRow> {
  const row = await c.env.DB.prepare(`${FORM_SELECT} WHERE f.id = ? AND f.deleted_at IS NULL`).bind(id).first<FormRow>()
  if (!row || !isFormType(row.type)) throw new HttpError(404, 'That form doesn’t exist or was deleted.')
  return row
}

function assertView(u: AuthedUser, row: FormRow) {
  if (!canViewForm(u, FORM_MAP[row.type])) throw new HttpError(403, 'Your committee can’t open this form.')
}

async function addHistory(db: D1Database, formId: number, u: AuthedUser, action: string, summary: string, snapshot?: object) {
  await db
    .prepare('INSERT INTO form_history (form_id, user_id, user_name, action, summary, snapshot) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(formId, u.id, u.name, action, summary, snapshot ? JSON.stringify(snapshot) : null)
    .run()
}

/** Autosave sends many small saves: fold edits by the same person within 10 minutes into one history entry. */
async function addEditHistory(db: D1Database, formId: number, u: AuthedUser, summary: string, snapshot?: object) {
  const last = await db
    .prepare('SELECT id, user_id, action, summary, created_at, snapshot FROM form_history WHERE form_id = ? ORDER BY id DESC LIMIT 1')
    .bind(formId)
    .first<{ id: number; user_id: number; action: string; summary: string; created_at: string; snapshot: string | null }>()
  const recent = last && last.action === 'Edited' && last.user_id === u.id && Date.now() - new Date(last.created_at).getTime() < 10 * 60e3
  if (!recent) return addHistory(db, formId, u, 'Edited', summary, snapshot)
  const parts = [...new Set([...last.summary.split('; '), ...summary.split('; ')])].filter(Boolean)
  const merged = parts.join('; ').slice(0, 400)
  await db
    .prepare('UPDATE form_history SET summary = ?, snapshot = COALESCE(?, snapshot), created_at = ? WHERE id = ?')
    .bind(merged, snapshot ? JSON.stringify(snapshot) : null, nowIso(), last.id)
    .run()
}

async function userSignature(db: D1Database, userId: number) {
  const r = await db.prepare('SELECT signature FROM users WHERE id = ?').bind(userId).first<{ signature: string | null }>()
  return r?.signature ?? null
}

async function addSignoff(
  db: D1Database, formId: number, step: number, label: string, action: Signoff['action'], u: AuthedUser, comment: string, withSignature: boolean,
) {
  const sig = withSignature ? await userSignature(db, u.id) : null
  await db
    .prepare(`INSERT INTO form_signoffs (form_id, step, step_label, action, user_id, user_name, user_position, comment, signature)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(formId, step, label, action, u.id, u.name, u.position, comment.slice(0, 1000), sig)
    .run()
}

async function toRecord(db: D1Database, u: AuthedUser, row: FormRow): Promise<FormRecord> {
  const def = FORM_MAP[row.type]
  const { results } = await db
    .prepare('SELECT * FROM form_signoffs WHERE form_id = ? ORDER BY id')
    .bind(row.id)
    .all<Omit<Signoff, 'superseded'> & { superseded: number }>()
  const status = row.status
  return {
    ...toListItem(row),
    data: parseData(row.data),
    checklist: JSON.parse(row.checklist || '{}'),
    revision_note: row.revision_note,
    version: row.version,
    created_by: row.created_by,
    signoffs: results.map((s) => ({ ...s, superseded: !!s.superseded })),
    can: {
      edit: canEditForm(u, def, status),
      approve: canApproveNow(u, row.type, status, row.step) && !isSelfCheck(u, row, results),
      override: canOverrideStatus(u, def),
      delete: canDeleteForm(u, def, status, row.created_by),
    },
  }
}

/** The person who submitted a form can't also do its Co-Head check. */
function isSelfCheck(u: AuthedUser, row: FormRow, signoffs: { step: number; action: string; user_id: number | null; superseded: number | boolean }[]) {
  const step = FORM_MAP[row.type].chain[row.step - 1]
  if (!step || step.role !== 'cohead') return false
  const submit = [...signoffs].reverse().find((s) => s.action === 'submit' && !s.superseded)
  return submit?.user_id === u.id
}

const body = async <T>(c: { req: { json: <X>() => Promise<X> } }): Promise<T> => {
  try {
    return await c.req.json<T>()
  } catch {
    throw new HttpError(400, 'The request body isn’t valid JSON.')
  }
}

const optionalId = (v: unknown): number | null => (v === null || v === undefined || v === '' ? null : Number.isInteger(Number(v)) ? Number(v) : null)

export const forms = new Hono<AppEnv>()

forms.get('/', async (c) => {
  const u = c.get('user')
  const types = visibleFormTypes(u)
  const requested = c.req.query('type')
  const list = requested ? types.filter((t) => t === requested) : types
  if (!list.length) return c.json([])
  const where = [`f.deleted_at IS NULL`, `f.type IN (${list.map(() => '?').join(',')})`]
  const params: (string | number)[] = [...list]
  const event = c.req.query('event')
  if (event) { where.push('f.event_id = ?'); params.push(Number(event)) }
  const { results } = await c.env.DB.prepare(`${FORM_SELECT} WHERE ${where.join(' AND ')} ORDER BY f.updated_at DESC LIMIT 1000`)
    .bind(...params)
    .all<FormRow>()
  return c.json(results.map(toListItem))
})

forms.post('/', async (c) => {
  const u = c.get('user')
  const b = await body<{ type: string; event_id?: unknown; data?: unknown; assignee_id?: unknown; filled_by_id?: unknown }>(c)
  if (!isFormType(b.type)) throw new HttpError(400, 'Unknown form type.')
  const def = FORM_MAP[b.type]
  if (!canCreateForm(u, def)) throw new HttpError(403, `Only the ${def.owner} committee can create a ${def.short}.`)
  const data = b.data ? sanitizeData(b.type, b.data) : { fields: {}, tables: {} }
  for (const f of def.headerSections.flatMap((s) => s.fields)) {
    if (f.defaultValue !== undefined && data.fields[f.key] === undefined) data.fields[f.key] = f.defaultValue
  }
  const status: Status = hasContent(def, data) ? 'Ongoing' : 'To be Filled'
  const res = await c.env.DB.prepare(
    `INSERT INTO forms (type, event_id, title, status, data, assignee_id, filled_by_id, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
  )
    .bind(b.type, optionalId(b.event_id), deriveTitle(def, data), status, JSON.stringify(data), optionalId(b.assignee_id) ?? u.id, optionalId(b.filled_by_id) ?? u.id, u.id)
    .first<{ id: number }>()
  await addHistory(c.env.DB, res!.id, u, 'Created', `Created ${def.short}`, { data })
  return c.json({ id: res!.id }, 201)
})

forms.get('/:id', async (c) => {
  const u = c.get('user')
  const row = await loadForm(c, Number(c.req.param('id')))
  assertView(u, row)
  return c.json(await toRecord(c.env.DB, u, row))
})

forms.put('/:id', async (c) => {
  const u = c.get('user')
  const row = await loadForm(c, Number(c.req.param('id')))
  assertView(u, row)
  const def = FORM_MAP[row.type]
  if (!canCreateForm(u, def)) throw new HttpError(403, `Only the ${def.owner} committee can change this form.`)
  const b = await body<{
    version: number; data?: unknown; event_id?: unknown; assignee_id?: unknown; filled_by_id?: unknown; drive_url?: unknown; checklist?: unknown
  }>(c)
  if (b.version !== row.version) throw new HttpError(409, 'Someone else saved this form while you were editing. Reload to see their changes.')

  const editable = canEditForm(u, def, row.status)
  const before = parseData(row.data)
  let data = before
  let summary = ''
  if (b.data !== undefined || b.event_id !== undefined || b.filled_by_id !== undefined) {
    if (!editable) throw new HttpError(423, `This form is “${row.status}”, so its contents are locked.`)
    if (b.data !== undefined) {
      data = sanitizeData(row.type, b.data)
      summary = describeChanges(def, before, data)
    }
  }
  const driveUrl = typeof b.drive_url === 'string' ? b.drive_url.trim().slice(0, 1000) : row.drive_url
  if (driveUrl && !/^https?:\/\//i.test(driveUrl)) throw new HttpError(400, 'The Drive link must start with https://')
  const checklist = b.checklist && typeof b.checklist === 'object' ? JSON.stringify(b.checklist) : row.checklist
  const eventId = b.event_id !== undefined ? optionalId(b.event_id) : row.event_id
  const assignee = b.assignee_id !== undefined ? optionalId(b.assignee_id) : row.assignee_id
  const filledBy = b.filled_by_id !== undefined ? optionalId(b.filled_by_id) : row.filled_by_id
  const status: Status = row.status === 'To be Filled' && hasContent(def, data) ? 'Ongoing' : row.status

  const meta: string[] = []
  if (eventId !== row.event_id) meta.push('event')
  if (assignee !== row.assignee_id) meta.push('assigned member')
  if (filledBy !== row.filled_by_id) meta.push('filled-by')
  if (driveUrl !== row.drive_url) meta.push('Drive link')
  if (checklist !== row.checklist) meta.push('packet checklist')
  const fullSummary = [summary, meta.length ? `Changed ${meta.join(', ')}` : ''].filter(Boolean).join('; ')

  const res = await c.env.DB.prepare(
    `UPDATE forms SET data = ?, title = ?, status = ?, event_id = ?, assignee_id = ?, filled_by_id = ?, drive_url = ?, checklist = ?,
       version = version + 1, updated_at = ? WHERE id = ? AND version = ?`,
  )
    .bind(JSON.stringify(data), deriveTitle(def, data), status, eventId, assignee, filledBy, driveUrl, checklist, nowIso(), row.id, row.version)
    .run()
  if (!res.meta.changes) throw new HttpError(409, 'Someone else saved this form while you were editing. Reload to see their changes.')
  if (fullSummary) await addEditHistory(c.env.DB, row.id, u, fullSummary, summary ? { data } : undefined)
  return c.json(await toRecord(c.env.DB, u, await loadForm(c, row.id)))
})

forms.post('/:id/submit', async (c) => {
  const u = c.get('user')
  const row = await loadForm(c, Number(c.req.param('id')))
  assertView(u, row)
  const def = FORM_MAP[row.type]
  if (!canEditForm(u, def, row.status)) throw new HttpError(403, 'You can’t submit this form right now.')
  const problems = validate(def, parseData(row.data))
  if (problems.length) throw new HttpError(422, `Fix these first: ${problems.slice(0, 6).join('; ')}${problems.length > 6 ? '…' : ''}`)
  const b = await body<{ comment?: string }>(c).catch(() => ({ comment: '' }))
  const now = nowIso()
  await c.env.DB.prepare('UPDATE form_signoffs SET superseded = 1 WHERE form_id = ? AND superseded = 0').bind(row.id).run()
  await addSignoff(c.env.DB, row.id, 0, 'Prepared by', 'submit', u, b.comment ?? '', true)
  await c.env.DB.prepare(
    `UPDATE forms SET status = 'For Approval', step = 1, submitted_at = ?, approved_at = NULL, revision_note = '', filled_by_id = COALESCE(filled_by_id, ?),
       version = version + 1, updated_at = ? WHERE id = ?`,
  ).bind(now, u.id, now, row.id).run()
  await addHistory(c.env.DB, row.id, u, 'Submitted', `Submitted for ${def.chain[0].label}`)
  return c.json(await toRecord(c.env.DB, u, await loadForm(c, row.id)))
})

forms.post('/:id/approve', async (c) => {
  const u = c.get('user')
  const row = await loadForm(c, Number(c.req.param('id')))
  assertView(u, row)
  const def = FORM_MAP[row.type]
  const rec = await toRecord(c.env.DB, u, row)
  if (!rec.can.approve) throw new HttpError(403, 'This form isn’t waiting for your sign-off.')
  const b = await body<{ comment?: string }>(c).catch(() => ({ comment: '' }))
  const step = def.chain[row.step - 1]
  const last = row.step >= def.chain.length
  const now = nowIso()
  await addSignoff(c.env.DB, row.id, row.step, step.signLabel, 'approve', u, b.comment ?? '', true)
  await c.env.DB.prepare(
    `UPDATE forms SET status = ?, step = ?, approved_at = ?, version = version + 1, updated_at = ? WHERE id = ?`,
  ).bind(last ? 'Approved' : 'For Approval', last ? row.step : row.step + 1, last ? now : null, now, row.id).run()
  await addHistory(c.env.DB, row.id, u, 'Signed off', `${step.label} signed${last ? ', and the form is approved' : `. Now waiting on ${def.chain[row.step].label}`}`)
  return c.json(await toRecord(c.env.DB, u, await loadForm(c, row.id)))
})

forms.post('/:id/revise', async (c) => {
  const u = c.get('user')
  const row = await loadForm(c, Number(c.req.param('id')))
  assertView(u, row)
  const def = FORM_MAP[row.type]
  const rec = await toRecord(c.env.DB, u, row)
  if (!rec.can.approve) throw new HttpError(403, 'This form isn’t waiting for your sign-off.')
  const b = await body<{ comment?: string }>(c)
  const comment = (b.comment ?? '').trim()
  if (!comment) throw new HttpError(400, 'Say what needs to change.')
  const step = def.chain[row.step - 1]
  await c.env.DB.prepare('UPDATE form_signoffs SET superseded = 1 WHERE form_id = ? AND superseded = 0').bind(row.id).run()
  await addSignoff(c.env.DB, row.id, row.step, step.signLabel, 'revise', u, comment, false)
  await c.env.DB.prepare(
    `UPDATE forms SET status = 'For Revision', step = 0, revision_note = ?, version = version + 1, updated_at = ? WHERE id = ?`,
  ).bind(comment.slice(0, 1000), nowIso(), row.id).run()
  await addHistory(c.env.DB, row.id, u, 'Sent back', `${step.label} asked for revision: ${comment.slice(0, 140)}`)
  return c.json(await toRecord(c.env.DB, u, await loadForm(c, row.id)))
})

forms.post('/:id/status', async (c) => {
  const u = c.get('user')
  const row = await loadForm(c, Number(c.req.param('id')))
  assertView(u, row)
  const def = FORM_MAP[row.type]
  if (!canOverrideStatus(u, def)) throw new HttpError(403, 'Only the committee head, the President or an admin can set a status by hand.')
  const b = await body<{ status: Status; comment?: string; step?: number }>(c)
  if (!STATUSES.includes(b.status)) throw new HttpError(400, 'Unknown status.')
  const comment = (b.comment ?? '').trim()
  if (!comment) throw new HttpError(400, 'Add a short reason for the status change.')
  let step = 0
  if (b.status === 'For Approval') step = Math.min(Math.max(1, Number(b.step) || row.step || 1), def.chain.length)
  if (b.status === 'Approved') step = def.chain.length
  const now = nowIso()
  await addSignoff(c.env.DB, row.id, step, `Status set to ${b.status}`, 'status', u, comment, false)
  await c.env.DB.prepare(
    `UPDATE forms SET status = ?, step = ?, approved_at = ?, submitted_at = COALESCE(submitted_at, ?), revision_note = ?,
       version = version + 1, updated_at = ? WHERE id = ?`,
  )
    .bind(b.status, step, b.status === 'Approved' ? now : null, b.status === 'For Approval' ? now : null,
      b.status === 'For Revision' ? comment.slice(0, 1000) : '', now, row.id)
    .run()
  await addHistory(c.env.DB, row.id, u, 'Status changed', `From ${row.status} to ${b.status}: ${comment.slice(0, 140)}`)
  return c.json(await toRecord(c.env.DB, u, await loadForm(c, row.id)))
})

forms.delete('/:id', async (c) => {
  const u = c.get('user')
  const row = await loadForm(c, Number(c.req.param('id')))
  assertView(u, row)
  if (!canDeleteForm(u, FORM_MAP[row.type], row.status, row.created_by)) throw new HttpError(403, 'You can’t delete this form.')
  await c.env.DB.prepare('UPDATE forms SET deleted_at = ?, updated_at = ? WHERE id = ?').bind(nowIso(), nowIso(), row.id).run()
  await addHistory(c.env.DB, row.id, u, 'Deleted', 'Form deleted')
  return c.json({ ok: true })
})

forms.get('/:id/history', async (c) => {
  const u = c.get('user')
  const row = await loadForm(c, Number(c.req.param('id')))
  assertView(u, row)
  const { results } = await c.env.DB.prepare(
    'SELECT id, user_name, action, summary, created_at, snapshot IS NOT NULL AS has_snapshot FROM form_history WHERE form_id = ? ORDER BY id DESC',
  ).bind(row.id).all<Omit<HistoryEntry, 'has_snapshot'> & { has_snapshot: number }>()
  return c.json(results.map((h) => ({ ...h, has_snapshot: !!h.has_snapshot })))
})

forms.get('/:id/history/:hid', async (c) => {
  const u = c.get('user')
  const row = await loadForm(c, Number(c.req.param('id')))
  assertView(u, row)
  const h = await c.env.DB.prepare('SELECT snapshot FROM form_history WHERE id = ? AND form_id = ?')
    .bind(Number(c.req.param('hid')), row.id)
    .first<{ snapshot: string | null }>()
  if (!h?.snapshot) throw new HttpError(404, 'No saved copy for that entry.')
  return c.json(JSON.parse(h.snapshot))
})

forms.post('/:id/restore/:hid', async (c) => {
  const u = c.get('user')
  const row = await loadForm(c, Number(c.req.param('id')))
  assertView(u, row)
  const def = FORM_MAP[row.type]
  if (!canEditForm(u, def, row.status)) throw new HttpError(423, 'This form is locked, so it can’t be restored now.')
  const h = await c.env.DB.prepare('SELECT snapshot, created_at FROM form_history WHERE id = ? AND form_id = ?')
    .bind(Number(c.req.param('hid')), row.id)
    .first<{ snapshot: string | null; created_at: string }>()
  if (!h?.snapshot) throw new HttpError(404, 'No saved copy for that entry.')
  const data = sanitizeData(row.type, JSON.parse(h.snapshot).data)
  await c.env.DB.prepare('UPDATE forms SET data = ?, title = ?, version = version + 1, updated_at = ? WHERE id = ?')
    .bind(JSON.stringify(data), deriveTitle(def, data), nowIso(), row.id)
    .run()
  await addHistory(c.env.DB, row.id, u, 'Restored', `Restored the version from ${new Date(h.created_at).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })}`, { data })
  return c.json(await toRecord(c.env.DB, u, await loadForm(c, row.id)))
})
