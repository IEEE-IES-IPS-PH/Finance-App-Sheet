import { useEffect, useState } from 'react'
import type { SummaryResponse } from '../../shared/types'
import { api } from './api'

/** Returns sidebar badge counts: forms waiting on the user and inputs waiting on Finance. */
export function useQueueCounts() {
  const [counts, setCounts] = useState({ queue: 0, inputs: 0 })
  useEffect(() => {
    let alive = true
    const load = () => api.get<SummaryResponse>('/summary')
      .then((s) => alive && setCounts({ queue: s.myQueue.length, inputs: s.pendingSubmissions }))
      .catch(() => undefined)
    load()
    const t = setInterval(load, 60_000)
    window.addEventListener('forms:changed', load)
    return () => { alive = false; clearInterval(t); window.removeEventListener('forms:changed', load) }
  }, [])
  return counts
}
