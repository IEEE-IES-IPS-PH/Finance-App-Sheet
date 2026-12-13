/**
 * @fileoverview The signed-in user, plus reference data (people, events,
 * settings) that most pages need and that is loaded once per session.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { SessionUser } from '../../shared/org'
import type { EventRecord, PublicUser, Settings } from '../../shared/types'
import { DEFAULT_SETTINGS } from '../../shared/defaults'
import { api, ApiError } from './api'

interface SessionValue {
  user: SessionUser | null
  loading: boolean
  needsSetup: boolean
  refreshUser: () => Promise<void>
  signOut: () => Promise<void>
}

const SessionCtx = createContext<SessionValue | null>(null)

async function loadSession(): Promise<{ user: SessionUser | null; needsSetup: boolean }> {
  try {
    return { user: await api.get<SessionUser>('/auth/me'), needsSetup: false }
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      const s = await api.get<{ needsSetup: boolean }>('/setup/status').catch(() => ({ needsSetup: false }))
      return { user: null, needsSetup: s.needsSetup }
    }
    return { user: null, needsSetup: false }
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [needsSetup, setNeedsSetup] = useState(false)

  const refreshUser = useCallback(async () => {
    const r = await loadSession()
    setUser(r.user)
    setNeedsSetup(r.needsSetup)
    setLoading(false)
  }, [])

  useEffect(() => {
    let alive = true
    loadSession().then((r) => {
      if (!alive) return
      setUser(r.user)
      setNeedsSetup(r.needsSetup)
      setLoading(false)
    })
    const onExpired = () => setUser(null)
    window.addEventListener('auth:expired', onExpired)
    return () => { alive = false; window.removeEventListener('auth:expired', onExpired) }
  }, [])

  const signOut = useCallback(async () => {
    await api.post('/auth/logout').catch(() => undefined)
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, loading, needsSetup, refreshUser, signOut }), [user, loading, needsSetup, refreshUser, signOut])
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>
}

export function useSession() {
  const v = useContext(SessionCtx)
  if (!v) throw new Error('useSession outside provider')
  return v
}

/** Returns the signed-in user. Only use inside the authenticated shell. */
export function useUser(): SessionUser {
  const { user } = useSession()
  if (!user) throw new Error('No user')
  return user
}

interface RefData {
  people: PublicUser[]
  events: EventRecord[]
  settings: Settings
  reloadPeople: () => void
  reloadEvents: () => void
  reloadSettings: () => void
}

const RefCtx = createContext<RefData | null>(null)

export function RefDataProvider({ children }: { children: ReactNode }) {
  const [people, setPeople] = useState<PublicUser[]>([])
  const [events, setEvents] = useState<EventRecord[]>([])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)

  const reloadPeople = useCallback(() => { api.get<PublicUser[]>('/people').then(setPeople).catch(() => undefined) }, [])
  const reloadEvents = useCallback(() => { api.get<EventRecord[]>('/events').then(setEvents).catch(() => undefined) }, [])
  const reloadSettings = useCallback(() => { api.get<Settings>('/settings').then(setSettings).catch(() => undefined) }, [])

  useEffect(() => {
    let alive = true
    Promise.all([
      api.get<PublicUser[]>('/people').catch(() => []),
      api.get<EventRecord[]>('/events').catch(() => []),
      api.get<Settings>('/settings').catch(() => DEFAULT_SETTINGS),
    ]).then(([p, e, s]) => {
      if (!alive) return
      setPeople(p)
      setEvents(e)
      setSettings(s)
    })
    return () => { alive = false }
  }, [])

  const value = useMemo(
    () => ({ people, events, settings, reloadPeople, reloadEvents, reloadSettings }),
    [people, events, settings, reloadPeople, reloadEvents, reloadSettings],
  )
  return <RefCtx.Provider value={value}>{children}</RefCtx.Provider>
}

export function useRefData() {
  const v = useContext(RefCtx)
  if (!v) throw new Error('useRefData outside provider')
  return v
}
