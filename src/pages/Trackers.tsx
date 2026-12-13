// One tracker per form: who signs at each step, status filters, and the list.

import { useMemo, useRef, type KeyboardEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { FORM_MAP, type FormType } from '../../shared/forms'
import { STATUSES, type Status } from '../../shared/org'
import { canActOnStep, canCreateForm, visibleFormTypes } from '../../shared/permissions'
import type { FormListItem } from '../../shared/types'
import { useRefData, useUser } from '../lib/session'
import { useFetch } from '../lib/useFetch'
import { TrackerTable } from '../components/TrackerTable'
import { Button, Card, EmptyState, PageHeader, Spinner } from '../components/ui'
import { IconPlus, IconSearch } from '../components/Icons'
import { useCreateForm } from '../lib/useCreateForm'

export function TrackersPage() {
  const user = useUser()
  const { people, events } = useRefData()
  const types = visibleFormTypes(user)
  const [params, setParams] = useSearchParams()
  const type = (types.includes(params.get('type') as FormType) ? params.get('type') : types[0]) as FormType
  const statusFilter = params.get('status') as Status | null
  const eventFilter = params.get('event') ?? ''
  const q = params.get('q') ?? ''
  const { data, loading, error } = useFetch<FormListItem[]>(type ? `/forms?type=${type}` : null)
  const { create, busy } = useCreateForm()
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }

  const counts = useMemo(() => {
    const c = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>
    for (const f of data ?? []) c[f.status]++
    return c
  }, [data])

  const filtered = (data ?? []).filter((f) =>
    (!statusFilter || f.status === statusFilter) &&
    (!eventFilter || String(f.event_id) === eventFilter) &&
    (!q || `${f.title} ${f.event_name ?? ''} ${f.assignee_name ?? ''}`.toLowerCase().includes(q.toLowerCase())),
  )

  if (!types.length) return <EmptyState title="No trackers for your committee yet" />
  const def = FORM_MAP[type]

  const onTabKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const n = (i + d + types.length) % types.length
    tabRefs.current[n]?.focus()
    setParams({ type: types[n] }, { replace: true })
  }

  return (
    <div>
      <PageHeader title="Trackers" />

      <div role="tablist" aria-label="Form trackers" className="-mx-1 mb-5 flex gap-1 overflow-x-auto px-1 pb-1">
        {types.map((t, i) => {
          const active = t === type
          return (
            <button key={t} ref={(el) => { tabRefs.current[i] = el }} role="tab" type="button" aria-selected={active} tabIndex={active ? 0 : -1}
              onClick={() => setParams({ type: t }, { replace: true })} onKeyDown={(e) => onTabKey(e, i)}
              className={`relative h-11 shrink-0 rounded-md px-4 font-display text-sm font-semibold whitespace-nowrap transition-colors ${active ? 'bg-white text-navy shadow-[var(--shadow-card)]' : 'text-slate hover:bg-white/70 hover:text-navy'}`}>
              {FORM_MAP[t].short}
              {active && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-navy" aria-hidden />}
            </button>
          )
        })}
      </div>

      <div role="tabpanel" aria-label={`${def.name} tracker`}>
        {/* Top portion: what form it is and who is in charge of approving */}
        <Card className="mb-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <h2 className="text-[22px] font-bold">{def.name}</h2>
              <p className="mt-1 text-sm text-slate">{def.blurb}</p>
            </div>
            {canCreateForm(user, def) && <Button busy={busy} onClick={() => create(def)}><IconPlus size={16} /> New {def.short}</Button>}
          </div>
          <dl className="mt-5 grid gap-3 sm:grid-cols-3">
            {def.chain.map((s, i) => {
              const names = people.filter((p) => canActOnStep({ ...p, is_admin: false }, s)).map((p) => p.name)
              return (
                <div key={s.label} className="rounded-md bg-canvas px-4 py-3">
                  <dt className="text-xs text-slate">{i + 1}. {s.label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-ink">{names.length ? names.join(', ') : <span className="font-normal text-fog">No one with this role yet</span>}</dd>
                </div>
              )
            })}
          </dl>
        </Card>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => set('status', null)} aria-pressed={!statusFilter}
            className={`h-9 rounded-full px-3.5 text-sm font-medium ${!statusFilter ? 'bg-navy text-white' : 'bg-white text-steel hover:bg-haze'}`}>
            All <span className="num opacity-80">{data?.length ?? 0}</span>
          </button>
          {STATUSES.map((s) => (
            <button key={s} type="button" onClick={() => set('status', statusFilter === s ? null : s)} aria-pressed={statusFilter === s}
              className={`h-9 rounded-full px-3.5 text-sm font-medium ${statusFilter === s ? 'bg-navy text-white' : 'bg-white text-steel hover:bg-haze'}`}>
              {s} <span className="num opacity-80">{counts[s]}</span>
            </button>
          ))}
          <div className="ml-auto flex w-full flex-wrap gap-2 sm:w-auto">
            <select aria-label="Filter by event" className="field h-9 w-full py-1 sm:w-48" value={eventFilter} onChange={(e) => set('event', e.target.value || null)}>
              <option value="">All events</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <div className="relative w-full sm:w-56">
              <IconSearch size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate" />
              <input type="search" aria-label="Search this tracker" placeholder="Search" className="field h-9 py-1 pl-9" value={q} onChange={(e) => set('q', e.target.value || null)} />
            </div>
          </div>
        </div>

        <Card className="overflow-hidden">
          {loading && !data ? <Spinner /> : error ? <EmptyState title="Couldn’t load this tracker">{error}</EmptyState> : filtered.length ? (
            <TrackerTable items={filtered} />
          ) : (
            <EmptyState title={data?.length ? 'Nothing matches these filters' : `No ${def.short} yet`}>
              {data?.length ? <button type="button" className="font-semibold text-navy-600 underline" onClick={() => setParams({ type }, { replace: true })}>Clear filters</button> : <Link className="font-semibold text-navy-600 underline" to={`/forms/${type}`}>Go to {def.name}</Link>}
            </EmptyState>
          )}
        </Card>
      </div>
    </div>
  )
}
