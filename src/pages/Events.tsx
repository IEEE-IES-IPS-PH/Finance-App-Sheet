import { useState } from 'react'
import { canEditEvents } from '../../shared/permissions'
import type { EventRecord } from '../../shared/types'
import { api } from '../lib/api'
import { fmtDate, yearOf } from '../lib/format'
import { useRefData, useUser } from '../lib/session'
import { Button, Card, EmptyState, ErrorNote, Field, LinkSlot, Modal, PageHeader, useToast } from '../components/ui'
import { IconPlus } from '../components/Icons'

export function EventsPage() {
  const user = useUser()
  const { events, reloadEvents } = useRefData()
  const [editing, setEditing] = useState<Partial<EventRecord> | null>(null)
  const canEdit = canEditEvents(user)
  const active = events.filter((e) => !e.archived)
  const archived = events.filter((e) => e.archived)

  return (
    <div>
      <PageHeader title="Events" description="Forms are filed under an event. Each event has a Drive folder inside FINAL FILES / year / event."
        actions={canEdit && <Button onClick={() => setEditing({})}><IconPlus size={16} /> Add event</Button>} />
      <Card className="overflow-hidden">
        {!events.length ? <EmptyState title="No events yet">{canEdit ? 'Add the first event so forms can be filed under it.' : 'Finance or Events adds them.'}</EmptyState> : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead><tr className="bg-haze/70 text-left">
                {['Event', 'Dates', 'Venue', 'Drive folder', ''].map((h, i) => <th key={i} scope="col" className="px-5 py-3 text-[13px] font-semibold text-ink">{h || <span className="sr-only">Actions</span>}</th>)}
              </tr></thead>
              <tbody>
                {[...active, ...archived].map((e) => (
                  <tr key={e.id} className={`border-t border-mist ${e.archived ? 'text-slate' : ''}`}>
                    <td className="px-5 py-3 font-semibold text-ink">{e.name}{e.archived && <span className="ml-2 rounded bg-haze px-1.5 py-px text-[11px] font-medium text-slate">Archived</span>}</td>
                    <td className="num px-5 py-3 whitespace-nowrap text-steel">{fmtDate(e.start_date)}{e.end_date && e.end_date !== e.start_date ? ` – ${fmtDate(e.end_date)}` : ''}</td>
                    <td className="px-5 py-3 text-steel">{e.venue || '—'}</td>
                    <td className="px-5 py-3">{e.drive_url ? <LinkSlot url={e.drive_url} label="Folder" /> : <span className="text-xs text-fog">FINAL FILES / {yearOf(e.start_date)} / {e.name}</span>}</td>
                    <td className="px-5 py-3 text-right">{canEdit && <Button variant="ghost" size="sm" onClick={() => setEditing(e)}>Edit</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && <EventModal initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reloadEvents() }} />}
    </div>
  )
}

function EventModal({ initial, onClose, onSaved }: { initial: Partial<EventRecord>; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const [e, setE] = useState({ name: '', start_date: '', end_date: '', venue: '', drive_url: '', notes: '', archived: false, ...initial })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: string, v: string | boolean) => setE((x) => ({ ...x, [k]: v }))
  async function save() {
    setBusy(true)
    setError('')
    try {
      const body = { ...e, start_date: e.start_date || null, end_date: e.end_date || null }
      if (initial.id) await api.patch(`/events/${initial.id}`, body)
      else await api.post('/events', body)
      toast(initial.id ? 'Event saved' : 'Event added')
      onSaved()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save') }
    setBusy(false)
  }
  return (
    <Modal open onClose={onClose} title={initial.id ? 'Edit event' : 'Add event'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button busy={busy} onClick={save}>{initial.id ? 'Save event' : 'Add event'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Event name" htmlFor="ev-name"><input id="ev-name" className="field h-11" value={e.name} onChange={(x) => set('name', x.target.value)} /></Field></div>
        <Field label="Start date" htmlFor="ev-start"><input id="ev-start" type="date" className="field h-11" value={e.start_date ?? ''} onChange={(x) => set('start_date', x.target.value)} /></Field>
        <Field label="End date" htmlFor="ev-end"><input id="ev-end" type="date" className="field h-11" value={e.end_date ?? ''} onChange={(x) => set('end_date', x.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label="Venue" htmlFor="ev-venue"><input id="ev-venue" className="field h-11" value={e.venue} onChange={(x) => set('venue', x.target.value)} /></Field></div>
        <div className="sm:col-span-2"><Field label="Drive folder" htmlFor="ev-drive" hint={`FINAL FILES / ${yearOf(e.start_date || null)} / ${e.name || 'EVENT NAME'}`}><input id="ev-drive" type="url" className="field h-11" placeholder="https://drive.google.com/…" value={e.drive_url} onChange={(x) => set('drive_url', x.target.value)} /></Field></div>
        <div className="sm:col-span-2"><Field label="Notes" htmlFor="ev-notes"><textarea id="ev-notes" className="field min-h-20" value={e.notes} onChange={(x) => set('notes', x.target.value)} /></Field></div>
        {initial.id && <label className="flex items-center gap-2 text-sm text-steel sm:col-span-2"><input type="checkbox" className="size-4 accent-[#1a3b6e]" checked={!!e.archived} onChange={(x) => set('archived', x.target.checked)} /> Archived (hidden from event pickers)</label>}
        <div className="sm:col-span-2"><ErrorNote>{error}</ErrorNote></div>
      </div>
    </Modal>
  )
}
