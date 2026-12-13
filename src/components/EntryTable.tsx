// Multi-entry table: add, edit and delete rows; computed columns and totals update as you type.

import { useEffect, useRef, useState } from 'react'
import { formatMoney, formatNumber, num, rowId, type FormData, type Row } from '../../shared/compute'
import { cellValue, tableTotals, type TableDef } from '../../shared/forms'
import { useRefData } from '../lib/session'
import { useToast } from './ui'
import { IconPlus, IconTrash } from './Icons'

interface Props {
  def: TableDef
  data: FormData
  disabled: boolean
  currency: 'PHP' | 'USD'
  onChange: (rows: Row[]) => void
}

export function EntryTable({ def, data, disabled, currency, onChange }: Props) {
  const rows = data.tables[def.key] ?? []
  const totals = tableTotals(def, data)
  const toast = useToast()
  const { settings } = useRefData()
  const lastAdded = useRef<string | null>(null)
  const [freshId, setFreshId] = useState<string | null>(null)
  const tableRef = useRef<HTMLTableElement>(null)
  const accountSuggestions = Object.values(settings.accounts).flat()

  useEffect(() => {
    if (!lastAdded.current) return
    const el = tableRef.current?.querySelector<HTMLElement>(`[data-row="${lastAdded.current}"] input, [data-row="${lastAdded.current}"] select`)
    el?.focus()
    lastAdded.current = null
  }, [rows.length])

  const update = (id: string, key: string, v: string) => onChange(rows.map((r) => (r._id === id ? { ...r, [key]: v } : r)))
  const add = () => {
    const r: Row = { _id: rowId() }
    lastAdded.current = r._id
    setFreshId(r._id)
    onChange([...rows, r])
  }
  const remove = (id: string) => {
    const idx = rows.findIndex((r) => r._id === id)
    const removed = rows[idx]
    onChange(rows.filter((r) => r._id !== id))
    toast(`Row ${idx + 1} deleted`, {
      action: { label: 'Undo', run: () => onChange([...rows.slice(0, idx), removed, ...rows.slice(idx)]) },
    })
  }

  const fmt = (type: string, v: number) => (type === 'money' ? formatMoney(v, currency) : formatNumber(v))
  const totalWidth = def.columns.reduce((a, c) => a + (c.width ?? 1), 0)
  const minWidth = Math.max(640, def.columns.length * 130)
  const hasTotals = Object.keys(totals).length > 0

  return (
    <div>
      <div className="relative overflow-x-auto rounded-md border border-mist">
        <table ref={tableRef} className="w-full border-collapse text-sm" style={{ minWidth }}>
          <caption className="sr-only">{def.title}</caption>
          <colgroup>
            {def.numbered && <col style={{ width: 56 }} />}
            {def.columns.map((c) => <col key={c.key} style={{ width: `${((c.width ?? 1) / totalWidth) * 100}%` }} />)}
            {!disabled && <col style={{ width: 64 }} />}
          </colgroup>
          <thead>
            <tr className="bg-haze text-left">
              {def.numbered && <th scope="col" className="px-3 py-3 text-[13px] font-semibold text-ink">No.</th>}
              {def.columns.map((c) => (
                <th key={c.key} scope="col" className={`px-3 py-3 text-[13px] font-semibold text-ink ${c.type === 'money' || c.type === 'number' ? 'text-right' : ''}`}>
                  {c.label}{c.required && <span className="text-ember" aria-hidden>*</span>}
                </th>
              ))}
              {!disabled && <th scope="col" className="px-3 py-3 text-center text-[13px] font-semibold text-ink"><span className="sr-only">Delete</span></th>}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={def.columns.length + 2} className="px-4 py-8 text-slate">
                  <p className="sticky left-4 w-max max-w-[calc(100vw-5rem)]">No entries yet.{!disabled && ' Use “' + (def.addLabel ?? 'Add entry') + '” below.'}</p>
                </td>
              </tr>
            )}
            {rows.map((r, index) => (
              <tr key={r._id} data-row={r._id} className={`border-t border-mist align-top ${r._id === freshId ? 'animate-row-in' : ''}`}>
                {def.numbered && <td className="num px-3 py-3.5 text-slate">{String(index + 1).padStart(3, '0')}</td>}
                {def.columns.map((c) => {
                  const label = `${c.label}, row ${index + 1}`
                  if (c.compute) {
                    const v = num(cellValue(c, r, { rows, index, data }))
                    return (
                      <td key={c.key} className="px-2 py-2">
                        <output className={`num flex h-10 items-center justify-end rounded-md bg-canvas px-3 font-medium ${v < 0 ? 'text-rose' : 'text-ink'}`} aria-label={label}>
                          {fmt(c.type, v)}
                        </output>
                      </td>
                    )
                  }
                  const v = r[c.key] === null || r[c.key] === undefined ? '' : String(r[c.key])
                  if (disabled) {
                    const shown = c.type === 'money' && v !== '' ? formatMoney(num(v), currency) : c.type === 'url' && v ? 'Link' : v || '—'
                    return (
                      <td key={c.key} className={`px-3 py-3.5 ${c.type === 'money' || c.type === 'number' ? 'num text-right' : ''}`}>
                        {c.type === 'url' && v ? <a className="text-navy-600 underline" href={v} target="_blank" rel="noopener noreferrer">Open link</a> : shown}
                      </td>
                    )
                  }
                  if (c.type === 'select') {
                    return (
                      <td key={c.key} className="px-2 py-2">
                        <select className="field h-10 px-2" value={v} aria-label={label} onChange={(e) => update(r._id, c.key, e.target.value)}>
                          <option value="">Select…</option>
                          {c.options?.map((o) => <option key={o}>{o}</option>)}
                        </select>
                      </td>
                    )
                  }
                  const sugg = c.suggestions === 'accounts' ? accountSuggestions : c.suggestions
                  const listId = sugg ? `${def.key}-${c.key}-list` : undefined
                  const numeric = c.type === 'money' || c.type === 'number'
                  return (
                    <td key={c.key} className="px-2 py-2">
                      <div className="relative">
                        {c.type === 'money' && <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-xs text-slate" aria-hidden>{currency === 'USD' ? '$' : '₱'}</span>}
                        <input
                          className={`field h-10 ${numeric ? 'num text-right' : ''} ${c.type === 'money' ? 'pl-6' : ''}`}
                          type={c.type === 'date' ? 'date' : c.type === 'url' ? 'url' : 'text'}
                          inputMode={numeric ? 'decimal' : undefined}
                          value={v}
                          placeholder={c.placeholder ?? (numeric ? '0' : undefined)}
                          aria-label={label}
                          list={listId}
                          onChange={(e) => update(r._id, c.key, numeric ? e.target.value.replace(/[^0-9.,-]/g, '') : e.target.value)}
                        />
                      </div>
                    </td>
                  )
                })}
                {!disabled && (
                  <td className="px-2 py-2 text-center">
                    <button type="button" onClick={() => remove(r._id)} className="inline-grid size-10 place-items-center rounded-md border border-rose/50 text-rose transition-colors hover:bg-rose-50"
                      aria-label={`Delete row ${index + 1}`}>
                      <IconTrash size={17} />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          {hasTotals && rows.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-mist bg-canvas/80">
                {def.numbered && <td />}
                {def.columns.map((c, i) => (
                  <td key={c.key} className={`px-3 py-3.5 font-display font-bold text-ink ${c.key in totals ? 'num text-right' : ''}`}>
                    {c.key in totals ? fmt(c.type, totals[c.key]) : i === 0 ? 'Total' : ''}
                  </td>
                ))}
                {!disabled && <td />}
              </tr>
            </tfoot>
          )}
        </table>
        {def.columns.map((c) => {
          const sugg = c.suggestions === 'accounts' ? accountSuggestions : c.suggestions
          return sugg ? <datalist key={c.key} id={`${def.key}-${c.key}-list`}>{sugg.map((s) => <option key={s} value={s} />)}</datalist> : null
        })}
      </div>
      {!disabled && (
        <button type="button" onClick={add}
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-md border border-navy px-4 font-display text-sm font-semibold text-navy transition-colors hover:bg-canvas">
          <IconPlus size={16} /> {def.addLabel ?? 'Add entry'}
        </button>
      )}
      {def.note && <p className="mt-3 text-xs text-slate">{def.note}</p>}
    </div>
  )
}
