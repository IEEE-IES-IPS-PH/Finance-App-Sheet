// Shared steps: sign in through the real login screen, call the API as someone, read totals.
import { expect, request, type APIRequestContext, type Page } from '@playwright/test'
import { EVENTS, PASSWORD, PEOPLE, type Who } from './people'

export const BASE = 'http://127.0.0.1:8788'

/** Sign in through the login screen, like a person would. */
export async function signIn(page: Page, who: Who) {
  await page.context().clearCookies()
  await page.goto('/')
  await page.getByLabel('Email').fill(PEOPLE[who].email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
}

/** An API client signed in as someone, for setting up data a test isn't about. */
export async function apiAs(who: Who): Promise<Api> {
  const ctx = await request.newContext({ baseURL: BASE, extraHTTPHeaders: { 'X-Requested-With': 'fetch' } })
  const res = await ctx.post('/api/auth/login', { data: { email: PEOPLE[who].email, password: PASSWORD } })
  if (!res.ok()) throw new Error(`login ${who}: ${await res.text()}`)
  return new Api(ctx)
}

export class Api {
  constructor(private ctx: APIRequestContext) {}
  private async json<T>(p: Promise<import('@playwright/test').APIResponse>): Promise<T> {
    const res = await p
    const body = await res.text()
    if (!res.ok()) throw new Error(`${res.status()} ${res.url()}: ${body}`)
    return (body ? JSON.parse(body) : null) as T
  }
  get<T = unknown>(path: string) { return this.json<T>(this.ctx.get(`/api${path}`)) }
  post<T = unknown>(path: string, data: unknown = {}) { return this.json<T>(this.ctx.post(`/api${path}`, { data })) }
  put<T = unknown>(path: string, data: unknown) { return this.json<T>(this.ctx.put(`/api${path}`, { data })) }
  async dispose() { await this.ctx.dispose() }
}

export async function eventId(name: keyof typeof EVENTS): Promise<number> {
  const api = await apiAs('member')
  const list = await api.get<{ id: number; name: string }[]>('/events')
  await api.dispose()
  return list.find((e) => e.name === EVENTS[name].name)!.id
}

/** Create a form through the API (as its preparer) and return its id. */
export async function createForm(who: Who, type: string, data: object, extra: Record<string, unknown> = {}): Promise<number> {
  const api = await apiAs(who)
  const { id } = await api.post<{ id: number }>('/forms', { type, data, ...extra })
  await api.dispose()
  return id
}

/** Submit a form and have each person in `signers` sign the next step. */
export async function submitAndSign(preparer: Who, id: number, signers: Who[]) {
  const p = await apiAs(preparer)
  await p.post(`/forms/${id}/submit`)
  await p.dispose()
  for (const s of signers) {
    const api = await apiAs(s)
    await api.post(`/forms/${id}/approve`)
    await api.dispose()
  }
}

/** Value of one line in a form's "Totals" card. */
export function totalsLine(page: Page, label: string) {
  return page.locator('dl > div', { has: page.locator('dt', { hasText: label }) }).locator('dd')
}

/** Wait until autosave has written the latest change. */
export async function waitForSave(page: Page) {
  await expect(page.locator('[aria-live=polite]').filter({ hasText: /Saved \d/ })).toBeVisible({ timeout: 15_000 })
}

export const peso = (n: number) => `₱ ${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const row = (n: number) => `, row ${n}`
