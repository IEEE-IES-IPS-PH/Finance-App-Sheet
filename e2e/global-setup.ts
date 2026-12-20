/** @fileoverview Seeds the test database with the admin, the cast, signatures and events. */
import { request } from '@playwright/test'
import { BASE } from './helpers'
import { EVENTS, PASSWORD, PEOPLE } from './people'
import { signaturePng } from './signature-png'

const TEMP = 'temporary-pass-1'
const headers = { 'X-Requested-With': 'fetch' }

export default async function globalSetup() {
  const admin = await request.newContext({ baseURL: BASE, extraHTTPHeaders: headers })
  const h = PEOPLE.headFinance
  const setup = await admin.post('/api/setup', { data: { ...h, password: PASSWORD } })
  if (!setup.ok()) throw new Error(`setup failed: ${await setup.text()}`)

  for (const [key, p] of Object.entries(PEOPLE)) {
    if (key === 'headFinance') continue
    const res = await admin.post('/api/admin/users', { data: { ...p, tempPassword: TEMP } })
    if (!res.ok()) throw new Error(`create ${p.email}: ${await res.text()}`)
    const ctx = await request.newContext({ baseURL: BASE, extraHTTPHeaders: headers })
    await ctx.post('/api/auth/login', { data: { email: p.email, password: TEMP } })
    const ch = await ctx.post('/api/me/password', { data: { current: TEMP, next: PASSWORD } })
    if (!ch.ok()) throw new Error(`password ${p.email}: ${await ch.text()}`)
    // The Co-Head is left without a signature so a test can draw one.
    if (key === 'president') await ctx.put('/api/me/signature', { data: { signature: signaturePng(3) } })
    await ctx.dispose()
  }
  await admin.put('/api/me/signature', { data: { signature: signaturePng(1) } })
  for (const e of Object.values(EVENTS)) await admin.post('/api/events', { data: e })
  await admin.dispose()
}
