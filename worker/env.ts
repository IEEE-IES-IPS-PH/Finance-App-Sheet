import type { Committee, Role } from '../shared/org'

export interface Env {
  DB: D1Database
  ASSETS: Fetcher
}

export interface AuthedUser {
  id: number
  email: string
  name: string
  committee: Committee
  role: Role
  position: string
  is_admin: boolean
  must_change_password: boolean
  has_signature: boolean
}

export type AppEnv = { Bindings: Env; Variables: { user: AuthedUser } }

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const nowIso = () => new Date().toISOString()

/** Reads the JSON request body, responding 400 if it isn't valid JSON. */
export async function readJson<T>(c: { req: { json: <X>() => Promise<X> } }): Promise<T> {
  try {
    return await c.req.json<T>()
  } catch {
    throw new HttpError(400, 'The request body isn’t valid JSON.')
  }
}
