import { useId } from 'react'
import { Link } from 'react-router'
import type { FieldDef } from '../../shared/forms'
import type { FormListItem } from '../../shared/types'
import { IconPlus, IconX } from './Icons'

interface Props {
  def: FieldDef
  value: unknown
  onChange: (v: unknown) => void
  disabled: boolean
  refOptions?: FormListItem[]
}

/** Renders the input for one header field of a form. */
export function FieldInput({ def, value, onChange, disabled, refOptions }: Props) {
  const id = useId()
  const str = value === undefined || value === null ? '' : String(value)
  const listId = `${id}-list`

  let control
  switch (def.type) {
    case 'textarea':
      control = <textarea id={id} className="field min-h-24 resize-y" value={str} onChange={(e) => onChange(e.target.value)} disabled={disabled} placeholder={def.placeholder} />
      break
    case 'select':
      control = (
        <select id={id} className="field h-11" value={str} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
          <option value="">Select…</option>
          {def.options?.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      )
      break
    case 'money':
      control = (
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate" aria-hidden>₱</span>
          <input id={id} inputMode="decimal" className="field num h-11 pl-7 text-right" value={str} placeholder="0.00"
            onChange={(e) => onChange(e.target.value.replace(/[^0-9.,-]/g, ''))} disabled={disabled} />
        </div>
      )
      break
    case 'number':
      control = <input id={id} type="number" min={0} className="field num h-11" value={str} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
      break
    case 'list': {
      const items: string[] = Array.isArray(value) && value.length ? (value as string[]) : ['']
      const type = def.listOf === 'email' ? 'email' : def.listOf === 'tel' ? 'tel' : 'text'
      control = (
        <div className="space-y-2" id={id}>
          {items.map((it, i) => (
            <div key={i} className="flex gap-2">
              <input type={type} className="field h-11" value={it} placeholder={def.placeholder} disabled={disabled}
                aria-label={`${def.label} ${i + 1}`}
                onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
              {!disabled && items.length > 1 && (
                <button type="button" className="grid size-11 shrink-0 place-items-center rounded-md text-slate hover:bg-rose-50 hover:text-rose"
                  onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove ${def.label} ${i + 1}`}>
                  <IconX size={16} />
                </button>
              )}
            </div>
          ))}
          {!disabled && (
            <button type="button" onClick={() => onChange([...items, ''])} className="inline-flex items-center gap-1 text-sm font-medium text-navy-600 hover:underline">
              <IconPlus size={14} /> Add another
            </button>
          )}
        </div>
      )
      break
    }
    case 'formRef': {
      control = (
        <div className="flex gap-2">
          <select id={id} className="field h-11" value={str} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
            <option value="">Not linked</option>
            {refOptions?.map((f) => <option key={f.id} value={String(f.id)}>{f.title} ({f.status})</option>)}
          </select>
          {str && <Link to={`/f/${str}`} className="inline-flex h-11 items-center rounded-md px-3 text-sm font-medium text-navy-600 hover:bg-haze">Open</Link>}
        </div>
      )
      break
    }
    default: {
      const type = def.type === 'url' ? 'url' : def.type === 'email' ? 'email' : def.type === 'tel' ? 'tel' : def.type
      control = (
        <>
          <input id={id} type={type} className="field h-11" value={str} placeholder={def.placeholder ?? (def.type === 'url' ? 'https://' : undefined)}
            onChange={(e) => onChange(e.target.value)} disabled={disabled} list={def.suggestions ? listId : undefined} />
          {def.suggestions && <datalist id={listId}>{def.suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
        </>
      )
    }
  }

  return (
    <div className={def.full ? 'sm:col-span-2' : ''}>
      <label className="label" htmlFor={id}>
        {def.label}
        {def.required && <span className="ml-0.5 text-ember" aria-label="required">*</span>}
      </label>
      {control}
      {def.help && <p className="mt-1 text-xs text-slate">{def.help}</p>}
    </div>
  )
}
