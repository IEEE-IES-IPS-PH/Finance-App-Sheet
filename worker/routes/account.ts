// First-run setup, sign in/out, profile, people directory, user admin and settings.

import { Hono } from 'hono'
import { DEFAULT_SETTINGS, LEGACY_LINK_LABELS } from '../../shared/defaults'
import { canManageUsers } from '../../shared/permissions'
import type { UserSummary } from '../../shared/org'
import type { PublicUser, Settings } from '../../shared/types'
import {
  USER_COLUMNS, destroySession, hashPassword, login, requireAuth, toAuthedUser, validateCommittee, validateEmail,
  validatePassword, validateRole, validateRoleFor, verifyPassword, createSession,
} from '../auth'
import { HttpError, nowIso, type AppEnv } from '../env'

const json = async <T>(c: { req: { json: <X>() => Promise<X> } }): Promise<T> => {
  try {
    return await c.req.json<T>()
  } catch {
    throw new HttpError(400, 'The request body isn’t valid JSON.')
  }
}

const cleanText = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export async function getSettings(db: D1Database): Promise<Settings> {
  const { results } = await db.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>()
  const map = Object.fromEntries(results.map((r) => [r.key, JSON.parse(r.value)]))
  const settings: Settings = { links: map.links ?? DEFAULT_SETTINGS.links, accounts: map.accounts ?? DEFAULT_SETTINGS.accounts }
  // Upgrade untouched first-version labels to the descriptive ones.
  settings.links = settings.links.map((l) => {
    const fresh = DEFAULT_SETTINGS.links.find((d) => d.id === l.id)
    return fresh && LEGACY_LINK_LABELS[l.id] === l.label ? { ...l, label: fresh.label } : l
  })
  return settings
}

/* ---------- Public: setup + login ---------- */
export const publicRoutes = new Hono<AppEnv>()

publicRoutes.get('/setup/status', async (c) => {
  const r = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM users').first<{ n: number }>()
  return c.json({ needsSetup: (r?.n ?? 0) === 0 })
})

publicRoutes.post('/setup', async (c) => {
  const count = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM users').first<{ n: number }>()
  if ((count?.n ?? 0) > 0) throw new HttpError(409, 'Setup is already done. Sign in instead.')
  const b = await json<Record<string, unknown>>(c)
  const email = validateEmail(b.email)
  const password = validatePassword(b.password)
  const name = cleanText(b.name)
  if (!name) throw new HttpError(400, 'Enter your name.')
  const committee = validateCommittee(b.committee ?? 'Finance')
  const role = validateRole(b.role ?? 'head')
  validateRoleFor(committee, role)
  const { hash, salt } = await hashPassword(password)
  const res = await c.env.DB.prepare(
    `INSERT INTO users (email, name, committee, role, position, is_admin, password_hash, password_salt, must_change_password)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, 0) RETURNING id`,
  ).bind(email, name, committee, role, cleanText(b.position) || 'Administrator', hash, salt).first<{ id: number }>()
  const stmts = Object.entries(DEFAULT_SETTINGS).map(([k, v]) =>
    c.env.DB.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').bind(k, JSON.stringify(v)),
  )
  await c.env.DB.batch(stmts)
  await createSession(c, res!.id, false)
  return c.json({ ok: true })
})

publicRoutes.post('/auth/login', async (c) => {
  const b = await json<{ email?: string; password?: string; remember?: boolean }>(c)
  await login(c, b.email, b.password, !!b.remember)
  return c.json({ ok: true })
})

publicRoutes.post('/auth/logout', async (c) => {
  await destroySession(c)
  return c.json({ ok: true })
})

/* ---------- Signed in (temporary password allowed) ---------- */
export const meRoutes = new Hono<AppEnv>()
meRoutes.get('/auth/me', requireAuth, (c) => c.json(c.get('user')))

meRoutes.post('/me/password', requireAuth, async (c) => {
  const u = c.get('user')
  const b = await json<{ current?: string; next?: string }>(c)
  const next = validatePassword(b.next)
  const row = await c.env.DB.prepare('SELECT password_hash, password_salt FROM users WHERE id = ?').bind(u.id).first<{ password_hash: string; password_salt: string }>()
  if (!row || !(await verifyPassword(String(b.current ?? ''), row.password_hash, row.password_salt))) {
    throw new HttpError(400, 'Your current password is incorrect.')
  }
  if (b.current === next) throw new HttpError(400, 'Choose a password different from the current one.')
  const { hash, salt } = await hashPassword(next)
  await c.env.DB.prepare('UPDATE users SET password_hash = ?, password_salt = ?, must_change_password = 0, updated_at = ? WHERE id = ?')
    .bind(hash, salt, nowIso(), u.id).run()
  await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id).run()
  await createSession(c, u.id, false)
  return c.json({ ok: true })
})

/* ---------- Signed in, password already changed ---------- */
export const accountRoutes = new Hono<AppEnv>()

accountRoutes.get('/me/signature', async (c) => {
  const r = await c.env.DB.prepare('SELECT signature FROM users WHERE id = ?').bind(c.get('user').id).first<{ signature: string | null }>()
  return c.json({ signature: r?.signature ?? null })
})

accountRoutes.put('/me/signature', async (c) => {
  const b = await json<{ signature: string | null }>(c)
  const sig = b.signature
  if (sig !== null) {
    if (typeof sig !== 'string' || !sig.startsWith('data:image/png;base64,')) throw new HttpError(400, 'The signature must be a PNG image.')
    if (sig.length > 250_000) throw new HttpError(400, 'That signature image is too large. Draw it again a little smaller.')
  }
  await c.env.DB.prepare('UPDATE users SET signature = ?, updated_at = ? WHERE id = ?').bind(sig, nowIso(), c.get('user').id).run()
  return c.json({ ok: true })
})

accountRoutes.get('/people', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, name, committee, role, position FROM users WHERE active = 1 ORDER BY committee, name',
  ).all<PublicUser>()
  return c.json(results)
})

accountRoutes.get('/settings', async (c) => c.json(await getSettings(c.env.DB)))

accountRoutes.put('/settings', async (c) => {
  const u = c.get('user')
  if (!u.is_admin && !(u.committee === 'Finance' && u.role === 'head')) throw new HttpError(403, 'Only an admin or the Head of Finance can change settings.')
  const b = await json<Partial<Settings>>(c)
  const stmts: D1PreparedStatement[] = []
  if (b.links) {
    if (!Array.isArray(b.links)) throw new HttpError(400, 'Links must be a list.')
    const links = b.links.slice(0, 30).map((l, i) => {
      const url = cleanText(l.url, 1000)
      if (url && !/^https?:\/\//i.test(url)) throw new HttpError(400, `“${l.label}” must start with https://`)
      return { id: cleanText(l.id, 20) || `LINK-${String(i + 1).padStart(3, '0')}`, label: cleanText(l.label) || 'Link', url }
    })
    stmts.push(c.env.DB.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind('links', JSON.stringify(links)))
  }
  if (b.accounts) {
    const accounts: Record<string, string[]> = {}
    for (const [k, v] of Object.entries(b.accounts)) {
      if (Array.isArray(v)) accounts[cleanText(k, 40)] = v.slice(0, 200).map((x) => cleanText(x, 80)).filter(Boolean)
    }
    stmts.push(c.env.DB.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind('accounts', JSON.stringify(accounts)))
  }
  if (stmts.length) await c.env.DB.batch(stmts)
  return c.json(await getSettings(c.env.DB))
})

/* ---------- Admin: users ---------- */
export const adminRoutes = new Hono<AppEnv>()
adminRoutes.use('*', async (c, next) => {
  if (!canManageUsers(c.get('user'))) throw new HttpError(403, 'Only admins can manage accounts.')
  await next()
})

adminRoutes.get('/users', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, name, email, committee, role, position, is_admin, active, (signature IS NOT NULL) AS has_signature
     FROM users ORDER BY active DESC, committee, name`,
  ).all<Omit<UserSummary, 'is_admin' | 'active' | 'has_signature'> & { is_admin: number; active: number; has_signature: number }>()
  return c.json(results.map((u) => ({ ...u, is_admin: !!u.is_admin, active: !!u.active, has_signature: !!u.has_signature })))
})

adminRoutes.post('/users', async (c) => {
  const b = await json<Record<string, unknown>>(c)
  const email = validateEmail(b.email)
  const name = cleanText(b.name)
  if (!name) throw new HttpError(400, 'Enter a name.')
  const temp = validatePassword(b.tempPassword)
  const committee = validateCommittee(b.committee)
  const role = validateRole(b.role)
  validateRoleFor(committee, role)
  const exists = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first()
  if (exists) throw new HttpError(409, 'An account with that email already exists.')
  const { hash, salt } = await hashPassword(temp)
  const res = await c.env.DB.prepare(
    `INSERT INTO users (email, name, committee, role, position, is_admin, password_hash, password_salt, must_change_password)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1) RETURNING id`,
  ).bind(email, name, committee, role, cleanText(b.position), b.is_admin ? 1 : 0, hash, salt).first<{ id: number }>()
  return c.json({ id: res!.id }, 201)
})

adminRoutes.patch('/users/:id', async (c) => {
  const me = c.get('user')
  const id = Number(c.req.param('id'))
  const b = await json<Record<string, unknown>>(c)
  const current = await c.env.DB.prepare(`SELECT ${USER_COLUMNS}, u.active FROM users u WHERE u.id = ?`).bind(id).first<Parameters<typeof toAuthedUser>[0] & { active: number }>()
  if (!current) throw new HttpError(404, 'No such account.')
  if (id === me.id && (b.is_admin === false || b.active === false)) throw new HttpError(400, 'You can’t remove your own admin access or deactivate yourself.')
  const next = {
    name: b.name !== undefined ? cleanText(b.name) || current.name : current.name,
    email: b.email !== undefined ? validateEmail(b.email) : current.email,
    committee: b.committee !== undefined ? validateCommittee(b.committee) : current.committee,
    role: b.role !== undefined ? validateRole(b.role) : current.role,
    position: b.position !== undefined ? cleanText(b.position) : current.position,
    is_admin: b.is_admin !== undefined ? (b.is_admin ? 1 : 0) : current.is_admin,
    active: b.active !== undefined ? (b.active ? 1 : 0) : current.active,
  }
  validateRoleFor(next.committee, next.role)
  await c.env.DB.prepare(
    'UPDATE users SET name = ?, email = ?, committee = ?, role = ?, position = ?, is_admin = ?, active = ?, updated_at = ? WHERE id = ?',
  ).bind(next.name, next.email, next.committee, next.role, next.position, next.is_admin, next.active, nowIso(), id).run()
  if (!next.active) await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run()
  return c.json({ ok: true })
})

adminRoutes.post('/users/:id/reset-password', async (c) => {
  const id = Number(c.req.param('id'))
  const b = await json<{ tempPassword?: string }>(c)
  const { hash, salt } = await hashPassword(validatePassword(b.tempPassword))
  const res = await c.env.DB.prepare(
    'UPDATE users SET password_hash = ?, password_salt = ?, must_change_password = 1, failed_logins = 0, locked_until = NULL, updated_at = ? WHERE id = ?',
  ).bind(hash, salt, nowIso(), id).run()
  if (!res.meta.changes) throw new HttpError(404, 'No such account.')
  await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run()
  return c.json({ ok: true })
})
