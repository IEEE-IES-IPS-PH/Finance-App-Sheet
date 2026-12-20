import { Hono } from 'hono'
import { canEditEvents } from '../../shared/permissions'
import type { EventRecord } from '../../shared/types'
import { HttpError, nowIso, readJson, type AppEnv } from '../env'

const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const date = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
const url = (v: unknown) => {
  const s = text(v, 1000)
  if (s && !/^https?:\/\//i.test(s)) throw new HttpError(400, 'The Drive link must start with https://')
  return s
}

export const events = new Hono<AppEnv>()

events.get('/', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM events ORDER BY archived, COALESCE(start_date, created_at) DESC').all<Omit<EventRecord, 'archived'> & { archived: number }>()
  return c.json(results.map((e) => ({ ...e, archived: !!e.archived })))
})

events.post('/', async (c) => {
  const u = c.get('user')
  if (!canEditEvents(u)) throw new HttpError(403, 'Only Finance or Events can add events.')
  const b = await readJson<Record<string, unknown>>(c)
  const name = text(b.name)
  if (!name) throw new HttpError(400, 'Enter the event name.')
  const res = await c.env.DB.prepare(
    'INSERT INTO events (name, start_date, end_date, venue, drive_url, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id',
  ).bind(name, date(b.start_date), date(b.end_date), text(b.venue), url(b.drive_url), text(b.notes, 2000), u.id).first<{ id: number }>()
  return c.json({ id: res!.id }, 201)
})

events.patch('/:id', async (c) => {
  if (!canEditEvents(c.get('user'))) throw new HttpError(403, 'Only Finance or Events can edit events.')
  const id = Number(c.req.param('id'))
  const cur = await c.env.DB.prepare('SELECT * FROM events WHERE id = ?').bind(id).first<Omit<EventRecord, 'archived'> & { archived: number }>()
  if (!cur) throw new HttpError(404, 'No such event.')
  const b = await readJson<Record<string, unknown>>(c)
  await c.env.DB.prepare(
    'UPDATE events SET name = ?, start_date = ?, end_date = ?, venue = ?, drive_url = ?, notes = ?, archived = ?, updated_at = ? WHERE id = ?',
  ).bind(
    b.name !== undefined ? text(b.name) || cur.name : cur.name,
    b.start_date !== undefined ? date(b.start_date) : cur.start_date,
    b.end_date !== undefined ? date(b.end_date) : cur.end_date,
    b.venue !== undefined ? text(b.venue) : cur.venue,
    b.drive_url !== undefined ? url(b.drive_url) : cur.drive_url,
    b.notes !== undefined ? text(b.notes, 2000) : cur.notes,
    b.archived !== undefined ? (b.archived ? 1 : 0) : cur.archived,
    nowIso(), id,
  ).run()
  return c.json({ ok: true })
})
