/**
 * @fileoverview Email and password sign-in, with PBKDF2 password hashes and
 * server-side sessions stored in D1.
 */

import type { Context, Next } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { COMMITTEES, ROLES, ROLE_LABELS, isValidRole, type Committee, type Role } from '../shared/org'
import { HttpError, type AppEnv, type AuthedUser } from './env'

const COOKIE = 'fin_session'
/** The highest PBKDF2 iteration count that Workers allows. */
const ITERATIONS = 100_000
const SESSION_DAYS_REMEMBER = 30
const SESSION_HOURS_DEFAULT = 12
const MAX_FAILED = 5
const LOCK_MINUTES = 15

const enc = new TextEncoder()

const toHex = (buf: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

const fromHex = (hex: string) => new Uint8Array(hex.match(/.{2}/g)!.map((h) => Number.parseInt(h, 16)))

function randomBytes(n: number) {
  const a = new Uint8Array(n)
  crypto.getRandomValues(a)
  return a
}

export async function hashPassword(password: string, saltHex?: string) {
  const salt = saltHex ? fromHex(saltHex) : randomBytes(16)
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, key, 256)
  return { hash: toHex(bits), salt: toHex(salt) }
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function verifyPassword(password: string, hash: string, salt: string) {
  const { hash: h } = await hashPassword(password, salt)
  return timingSafeEqual(h, hash)
}

async function sha256(s: string) {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(s)))
}

export function validatePassword(pw: unknown): string {
  if (typeof pw !== 'string' || pw.length < 10) throw new HttpError(400, 'Password must be at least 10 characters.')
  if (pw.length > 200) throw new HttpError(400, 'Password is too long.')
  return pw
}

export function validateEmail(e: unknown): string {
  if (typeof e !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())) throw new HttpError(400, 'Enter a valid email address.')
  return e.trim().toLowerCase()
}

export function validateCommittee(c: unknown) {
  if (!COMMITTEES.includes(c as never)) throw new HttpError(400, 'Unknown committee.')
  return c as (typeof COMMITTEES)[number]
}

export function validateRole(r: unknown) {
  if (!ROLES.includes(r as never)) throw new HttpError(400, 'Unknown role.')
  return r as (typeof ROLES)[number]
}

export function validateRoleFor(committee: Committee, role: Role) {
  if (!isValidRole(committee, role)) {
    throw new HttpError(400, committee === 'Executive'
      ? 'Executive accounts are either the President or a Member.'
      : `${committee} has Members, Co-Heads and a Head. ${ROLE_LABELS[role]} isn’t one of them.`)
  }
}

export async function createSession(c: Context<AppEnv>, userId: number, remember: boolean) {
  const token = toHex(randomBytes(32))
  const ms = remember ? SESSION_DAYS_REMEMBER * 864e5 : SESSION_HOURS_DEFAULT * 36e5
  const expires = new Date(Date.now() + ms)
  await c.env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), userId, expires.toISOString())
    .run()
  const secure = new URL(c.req.url).protocol === 'https:'
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    path: '/',
    ...(remember ? { expires } : {}),
  })
}

export async function destroySession(c: Context<AppEnv>) {
  const token = getCookie(c, COOKIE)
  if (token) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run()
  deleteCookie(c, COOKIE, { path: '/' })
}

interface UserRow {
  id: number
  email: string
  name: string
  committee: AuthedUser['committee']
  role: AuthedUser['role']
  position: string
  is_admin: number
  must_change_password: number
  has_signature: number
}

export const USER_COLUMNS =
  'u.id, u.email, u.name, u.committee, u.role, u.position, u.is_admin, u.must_change_password, (u.signature IS NOT NULL) AS has_signature'

export function toAuthedUser(r: UserRow): AuthedUser {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    committee: r.committee,
    role: r.role,
    position: r.position,
    is_admin: !!r.is_admin,
    must_change_password: !!r.must_change_password,
    has_signature: !!r.has_signature,
  }
}

/** Middleware that loads the session user, or responds 401 if there is no valid session. */
export async function requireAuth(c: Context<AppEnv>, next: Next) {
  const token = getCookie(c, COOKIE)
  if (!token) throw new HttpError(401, 'Please sign in.')
  const row = await c.env.DB.prepare(
    `SELECT ${USER_COLUMNS}, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND u.active = 1`,
  )
    .bind(await sha256(token))
    .first<UserRow & { expires_at: string }>()
  if (!row || row.expires_at < new Date().toISOString()) {
    deleteCookie(c, COOKIE, { path: '/' })
    throw new HttpError(401, 'Your session has ended. Please sign in again.')
  }
  c.set('user', toAuthedUser(row))
  await next()
}

/** Middleware that blocks everything but the auth routes until a temporary password is replaced. */
export async function requirePasswordChanged(c: Context<AppEnv>, next: Next) {
  if (c.get('user').must_change_password) throw new HttpError(403, 'Change your temporary password first.')
  await next()
}

export async function login(c: Context<AppEnv>, emailRaw: unknown, password: unknown, remember: boolean) {
  const email = validateEmail(emailRaw)
  if (typeof password !== 'string') throw new HttpError(400, 'Enter your password.')
  const row = await c.env.DB.prepare(
    'SELECT id, password_hash, password_salt, failed_logins, locked_until, active FROM users WHERE email = ?',
  )
    .bind(email)
    .first<{ id: number; password_hash: string; password_salt: string; failed_logins: number; locked_until: string | null; active: number }>()

  const generic = new HttpError(401, 'That email and password don’t match an active account.')
  if (!row || !row.active) {
    await hashPassword(password) // Keeps response time similar for unknown accounts.
    throw generic
  }
  if (row.locked_until && row.locked_until > new Date().toISOString()) {
    throw new HttpError(429, `Too many attempts. Try again after ${new Date(row.locked_until).toLocaleTimeString('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' })}.`)
  }
  const ok = await verifyPassword(password, row.password_hash, row.password_salt)
  if (!ok) {
    const failed = row.failed_logins + 1
    const lock = failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 6e4).toISOString() : null
    await c.env.DB.prepare('UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?')
      .bind(lock ? 0 : failed, lock, row.id)
      .run()
    throw generic
  }
  await c.env.DB.prepare('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ?').bind(row.id).run()
  await c.env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(new Date().toISOString()).run()
  await createSession(c, row.id, remember)
}
