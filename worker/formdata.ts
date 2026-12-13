// Cleans incoming form data against the schema and describes what changed between versions.

import type { Cell, FormData, Row } from '../shared/compute'
import { FORM_MAP, type FormDef, type FormType } from '../shared/forms'
import { HttpError } from './env'

const MAX_TEXT = 4000
const MAX_ROWS = 500

const clip = (v: unknown): Cell => {
  if (v === null || v === undefined) return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  return String(v).slice(0, MAX_TEXT)
}

export function parseData(raw: string | null | undefined): FormData {
  try {
    const d = JSON.parse(raw || '{}')
    return { fields: d.fields ?? {}, tables: d.tables ?? {} }
  } catch {
    return { fields: {}, tables: {} }
  }
}

/** Keeps only the fields and columns defined for the form type. Computed columns are never stored. */
export function sanitizeData(type: FormType, input: unknown): FormData {
  const def = FORM_MAP[type]
  if (!input || typeof input !== 'object') throw new HttpError(400, 'Form data is missing.')
  const src = input as { fields?: Record<string, unknown>; tables?: Record<string, unknown> }
  const out: FormData = { fields: {}, tables: {} }

  const fieldDefs = [...def.headerSections.flatMap((s) => s.fields), ...(def.footer ?? [])]
  for (const f of fieldDefs) {
    const v = src.fields?.[f.key]
    if (v === undefined) continue
    if (f.type === 'list') {
      out.fields[f.key] = Array.isArray(v) ? v.slice(0, 20).map((x) => String(x).slice(0, 200)) : []
    } else {
      out.fields[f.key] = clip(v)
    }
  }

  for (const t of def.tables) {
    const rows = src.tables?.[t.key]
    if (!Array.isArray(rows)) continue
    if (rows.length > MAX_ROWS) throw new HttpError(400, `“${t.title}” can hold at most ${MAX_ROWS} rows.`)
    out.tables[t.key] = rows.map((r: Record<string, unknown>, i) => {
      const row: Row = { _id: typeof r?._id === 'string' ? r._id.slice(0, 40) : `row${i}` }
      for (const col of t.columns) {
        if (col.compute) continue
        if (r?.[col.key] !== undefined) row[col.key] = clip(r[col.key])
      }
      return row
    })
  }
  return out
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? '') === JSON.stringify(b ?? '')

/** Human summary of edits, like a document's version history. */
export function describeChanges(def: FormDef, before: FormData, after: FormData): string {
  const parts: string[] = []
  const fieldDefs = [...def.headerSections.flatMap((s) => s.fields), ...(def.footer ?? [])]
  const changed = fieldDefs.filter((f) => !same(before.fields[f.key], after.fields[f.key])).map((f) => f.label)
  if (changed.length) parts.push(`Edited ${changed.slice(0, 4).join(', ')}${changed.length > 4 ? ` and ${changed.length - 4} more` : ''}`)

  for (const t of def.tables) {
    const a = before.tables[t.key] ?? []
    const b = after.tables[t.key] ?? []
    const aIds = new Map(a.map((r) => [r._id, r]))
    const bIds = new Set(b.map((r) => r._id))
    const added = b.filter((r) => !aIds.has(r._id)).length
    const removed = a.filter((r) => !bIds.has(r._id)).length
    const edited = b.filter((r) => aIds.has(r._id) && !same(aIds.get(r._id), r)).length
    const bits = [
      added && `added ${added} row${added > 1 ? 's' : ''}`,
      edited && `edited ${edited} row${edited > 1 ? 's' : ''}`,
      removed && `deleted ${removed} row${removed > 1 ? 's' : ''}`,
    ].filter(Boolean)
    if (bits.length) parts.push(`${t.title}: ${bits.join(', ')}`)
  }
  return parts.join('; ')
}
