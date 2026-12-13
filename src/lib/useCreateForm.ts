import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { FormDef } from '../../shared/forms'
import { useToast } from '../components/ui'
import { api } from './api'

/** Returns a function that creates a form of a given type and opens it. */
export function useCreateForm() {
  const navigate = useNavigate()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const create = async (def: FormDef) => {
    setBusy(true)
    try {
      const r = await api.post<{ id: number }>('/forms', { type: def.key })
      window.dispatchEvent(new CustomEvent('forms:changed'))
      navigate(`/f/${r.id}`)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not create the form.', { tone: 'error' })
    } finally {
      setBusy(false)
    }
  }
  return { create, busy }
}
