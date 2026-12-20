import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

interface State<T> { path: string | null; data: T | null; error: string | null }

/**
 * Loads JSON from the API whenever `path` changes. Pass null to skip loading.
 * `reload()` fetches again and `setData()` replaces the cached value.
 */
export function useFetch<T>(path: string | null) {
  const [state, setState] = useState<State<T>>({ path: null, data: null, error: null })

  useEffect(() => {
    if (!path) return
    let alive = true
    api.get<T>(path).then(
      (data) => { if (alive) setState({ path, data, error: null }) },
      (e: unknown) => { if (alive) setState({ path, data: null, error: e instanceof Error ? e.message : 'Could not load.' }) },
    )
    return () => { alive = false }
  }, [path])

  const reload = useCallback(async () => {
    if (!path) return
    try {
      const data = await api.get<T>(path)
      setState({ path, data, error: null })
    } catch (e) {
      setState((s) => ({ ...s, path, error: e instanceof Error ? e.message : 'Could not load.' }))
    }
  }, [path])

  const setData = useCallback((data: T) => setState((s) => ({ ...s, data })), [])

  const current = state.path === path
  return { data: current ? state.data : null, error: current ? state.error : null, loading: !!path && !current, reload, setData }
}
