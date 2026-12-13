// Committee inputs: what Events, Logistics, HR and Partnership hand to Finance.

import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { formatMoney, product, rowId, sum, type Row } from '../../shared/compute'
import { FORM_MAP } from '../../shared/forms'
import { canSeeAllSubmissions } from '../../shared/permissions'
import { SUBMISSION_KINDS, SUBMISSION_MAP, SUBMISSION_STATUSES, type SubmissionKind, type SubmissionStatus } from '../../shared/submissions'
import type { SubmissionRecord } from '../../shared/types'
import { api } from '../lib/api'
import { fmtDate } from '../lib/format'
import { useRefData, useUser } from '../lib/session'
import { useFetch } from '../lib/useFetch'
import { FieldInput } from '../components/FieldInput'
import { Button, Card, EmptyState, ErrorNote, Field, LinkSlot, Modal, PageHeader, Spinner, useToast } from '../components/ui'
import { IconPlus, IconSend, IconTrash } from '../components/Icons'

const STATUS_CLS: Record<SubmissionStatus, string> = {
  Submitted: 'bg-[#FEF1D2] text-[#7A4B00]',
  Received: 'bg-[#E4ECFD] text-navy-600',
  'Needs changes': 'bg-rose-50 text-rose',
  Used: 'bg-navy text-white',
}
const SubStatus = ({ s }: { s: SubmissionStatus }) => <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${STATUS_CLS[s]}`}>{s}</span>

export function InputsPage() {
  const user = useUser()
  const finance = canSeeAllSubmissions(user)
  const { data, loading, error, reload } = useFetch<SubmissionRecord[]>('/submissions')
  const [editing, setEditing] = useState<{ kind: SubmissionKind; rec?: SubmissionRecord } | null>(null)
  const [viewing, setViewing] = useState<SubmissionRecord | null>(null)
  const [filter, setFilter] = useState<SubmissionStatus | ''>(finance ? 'Submitted' : '')
  const myKinds = SUBMISSION_KINDS.filter((k) => k.committee === user.committee)
  const list = (data ?? []).filter((s) => !filter || s.status === filter)

  return (
    <div>
      <PageHeader
        title={finance ? 'Committee inputs' : 'Send to Finance'}
        description={finance
          ? 'Lists, quotations, requests and receipts sent by the other committees. Mark them received, ask for changes, or start a form from their items.'
          : `What ${user.committee} hands to Finance. You can edit a submission until Finance receives it.`}
      />

      {myKinds.length > 0 && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {myKinds.map((k) => (
            <Card key={k.key} className="flex flex-col p-5">
              <h2 className="text-base font-bold">{k.name}</h2>
              <p className="mt-1 flex-1 text-sm text-slate">{k.purpose}</p>
              <Button variant="secondary" size="sm" className="mt-4 self-start" onClick={() => setEditing({ kind: k })}><IconSend size={15} /> Send</Button>
            </Card>
          ))}
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {(['', ...SUBMISSION_STATUSES] as const).map((s) => (
          <button key={s || 'all'} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}
            className={`h-9 rounded-full px-3.5 text-sm font-medium ${filter === s ? 'bg-navy text-white' : 'bg-white text-steel hover:bg-haze'}`}>
            {s || 'All'} <span className="num opacity-80">{(data ?? []).filter((x) => !s || x.status === s).length}</span>
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        {loading && !data ? <Spinner /> : error ? <EmptyState title="Couldn’t load submissions">{error}</EmptyState> : !list.length ? (
          <EmptyState title={filter ? `Nothing “${filter}”` : 'Nothing sent yet'}>
            {finance ? 'New inputs from the committees show up here.' : 'Use one of the cards above to send something to Finance.'}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-mist">
            {list.map((s) => {
              const kind = SUBMISSION_MAP[s.kind]
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => setViewing(s)} className="flex w-full flex-wrap items-center gap-x-5 gap-y-1 px-6 py-4 text-left hover:bg-canvas">
                    <span className="w-24 shrink-0 font-display text-sm font-bold text-navy">{s.committee}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-ink">{s.title}</span>
                      <span className="block text-sm text-slate">{kind?.name}{s.event_name ? ` for ${s.event_name}` : ''}. Sent by {s.created_by_name ?? 'a former member'} on {fmtDate(s.created_at)}.</span>
                    </span>
                    {s.data.items.length > 0 && <span className="num text-sm text-steel">{s.data.items.length} item{s.data.items.length > 1 ? 's' : ''}</span>}
                    <SubStatus s={s.status} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {editing && <SubmissionEditor kind={editing.kind} rec={editing.rec} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void reload(); window.dispatchEvent(new CustomEvent('forms:changed')) }} />}
      {viewing && (
        <SubmissionViewer rec={viewing} finance={finance} onClose={() => setViewing(null)}
          onEdit={() => { setEditing({ kind: SUBMISSION_MAP[viewing.kind], rec: viewing }); setViewing(null) }}
          onChanged={(r) => { if (r) setViewing(r); else setViewing(null); void reload(); window.dispatchEvent(new CustomEvent('forms:changed')) }} />
      )}
    </div>
  )
}

function ItemsTable({ items }: { items: Row[] }) {
  return (
    <div className="relative overflow-x-auto rounded-md border border-mist">
      <table className="w-full min-w-[520px] text-sm">
        <thead><tr className="bg-haze text-left">
          {['Particulars', 'Establishment', 'Qty', 'Unit price', 'Amount'].map((h) => <th key={h} scope="col" className={`px-3 py-2 text-[13px] font-semibold text-ink ${['Qty', 'Unit price', 'Amount'].includes(h) ? 'text-right' : ''}`}>{h}</th>)}
        </tr></thead>
        <tbody>
          {items.map((it) => (
            <tr key={it._id} className="border-t border-mist">
              <td className="px-3 py-2">{it.particulars}</td>
              <td className="px-3 py-2 text-steel">{it.establishment}</td>
              <td className="num px-3 py-2 text-right">{it.qty}</td>
              <td className="num px-3 py-2 text-right">{formatMoney(Number(it.unitPrice) || 0)}</td>
              <td className="num px-3 py-2 text-right font-medium">{formatMoney(product(it.qty, it.unitPrice))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="border-t-2 border-mist bg-canvas font-semibold">
          <td className="px-3 py-2" colSpan={4}>Total</td>
          <td className="num px-3 py-2 text-right">{formatMoney(sum(items.map((it) => product(it.qty, it.unitPrice))))}</td>
        </tr></tfoot>
      </table>
    </div>
  )
}

function SubmissionViewer({ rec, finance, onClose, onEdit, onChanged }: {
  rec: SubmissionRecord; finance: boolean; onClose: () => void; onEdit: () => void; onChanged: (r: SubmissionRecord | null) => void
}) {
  const user = useUser()
  const toast = useToast()
  const navigate = useNavigate()
  const kind = SUBMISSION_MAP[rec.kind]
  const [remarks, setRemarks] = useState(rec.remarks)
  const [busy, setBusy] = useState('')
  const isOwner = rec.committee === user.committee || user.is_admin
  const editable = isOwner && (rec.status === 'Submitted' || rec.status === 'Needs changes')

  const setStatus = async (status: SubmissionStatus) => {
    setBusy(status)
    try {
      onChanged(await api.patch<SubmissionRecord>(`/submissions/${rec.id}`, { status, remarks }))
      toast(`Marked “${status}”`)
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not update', { tone: 'error' }) }
    setBusy('')
  }
  const startForm = async () => {
    setBusy('start')
    try {
      const r = await api.post<{ form_id: number }>(`/submissions/${rec.id}/start-form`)
      toast(`Started a ${FORM_MAP[kind.startsForm!].short} with ${rec.data.items.length} items`)
      onChanged(null)
      navigate(`/f/${r.form_id}`)
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not start the form', { tone: 'error' }) }
    setBusy('')
  }
  const withdraw = async () => {
    setBusy('del')
    try { await api.del(`/submissions/${rec.id}`); toast('Submission withdrawn'); onChanged(null) } catch (e) { toast(e instanceof Error ? e.message : 'Could not withdraw', { tone: 'error' }) }
    setBusy('')
  }

  return (
    <Modal open onClose={onClose} title={rec.title} wide
      footer={<>
        {editable && rec.created_by === user.id && rec.status === 'Submitted' && <Button variant="ghost" className="mr-auto text-rose hover:bg-rose-50" busy={busy === 'del'} onClick={withdraw}><IconTrash size={15} /> Withdraw</Button>}
        {editable && <Button variant="secondary" onClick={onEdit}>Edit</Button>}
        {finance && rec.status !== 'Used' && <>
          <Button variant="danger" busy={busy === 'Needs changes'} onClick={() => setStatus('Needs changes')}>Ask for changes</Button>
          {rec.status !== 'Received' && <Button variant="secondary" busy={busy === 'Received'} onClick={() => setStatus('Received')}>Mark received</Button>}
          {kind?.startsForm && rec.data.items.length > 0 && <Button busy={busy === 'start'} onClick={startForm}><IconPlus size={15} /> Start {FORM_MAP[kind.startsForm].short} from these items</Button>}
        </>}
      </>}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate">
          <SubStatus s={rec.status} />
          <span>{kind?.name} from {rec.committee}</span>
          <span>Sent by {rec.created_by_name ?? '—'} on {fmtDate(rec.created_at)}</span>
          {rec.event_name && <span>Event: {rec.event_name}</span>}
        </div>
        {kind && <p className="text-sm text-steel">{kind.purpose}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div><p className="label">Drive link</p>{rec.drive_url ? <LinkSlot url={rec.drive_url} label="Open folder" /> : <p className="text-sm text-fog">None</p>}</div>
          {kind?.fields.map((f) => <div key={f.key}><p className="label">{f.label}</p><p className="text-sm whitespace-pre-wrap text-ink">{String(rec.data.fields[f.key] ?? '—')}</p></div>)}
        </div>
        {rec.notes && <div><p className="label">Notes</p><p className="text-sm whitespace-pre-wrap text-ink">{rec.notes}</p></div>}
        {rec.data.items.length > 0 && <ItemsTable items={rec.data.items} />}
        {rec.linked_form_id && <p className="text-sm">Used in <Link className="font-semibold text-navy-600 underline" to={`/f/${rec.linked_form_id}`}>form #{rec.linked_form_id}</Link>.</p>}
        {finance && rec.status !== 'Used' ? (
          <Field label="Remarks for the committee" htmlFor="sub-remarks">
            <textarea id="sub-remarks" className="field min-h-20" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Shown to the committee with the status" />
          </Field>
        ) : rec.remarks ? <div className="rounded-md bg-canvas px-4 py-3 text-sm"><p className="font-semibold text-navy">Finance remarks</p><p className="text-steel">{rec.remarks}</p></div> : null}
      </div>
    </Modal>
  )
}

function SubmissionEditor({ kind, rec, onClose, onSaved }: { kind: SubmissionKind; rec?: SubmissionRecord; onClose: () => void; onSaved: () => void }) {
  const { events } = useRefData()
  const toast = useToast()
  const [title, setTitle] = useState(rec?.title ?? '')
  const [eventId, setEventId] = useState<string>(rec?.event_id ? String(rec.event_id) : '')
  const [drive, setDrive] = useState(rec?.drive_url ?? '')
  const [notes, setNotes] = useState(rec?.notes ?? '')
  const [fields, setFields] = useState<Record<string, unknown>>(rec?.data.fields ?? {})
  const [items, setItems] = useState<Row[]>(rec?.data.items.length ? rec.data.items : kind.hasItems ? [{ _id: rowId() }] : [])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const setItem = (id: string, k: string, v: string) => setItems((xs) => xs.map((x) => (x._id === id ? { ...x, [k]: v } : x)))

  async function save() {
    setBusy(true)
    setError('')
    const body = { kind: kind.key, title: title || kind.name, event_id: eventId || null, drive_url: drive, notes, data: { fields, items: items.filter((i) => String(i.particulars ?? '').trim()) } }
    try {
      if (rec) await api.patch(`/submissions/${rec.id}`, body)
      else await api.post('/submissions', body)
      toast(rec ? 'Submission updated' : `Sent to Finance`)
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={rec ? `Edit: ${kind.name}` : kind.name} wide
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button busy={busy} onClick={save}><IconSend size={15} /> {rec ? 'Save changes' : 'Send to Finance'}</Button></>}>
      <div className="space-y-5">
        <p className="text-sm text-steel">{kind.purpose}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" htmlFor="sub-title"><input id="sub-title" className="field h-11" value={title} placeholder={kind.name} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Event" htmlFor="sub-event">
            <select id="sub-event" className="field h-11" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              <option value="">Not tied to an event</option>
              {events.filter((e) => !e.archived).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </Field>
          <Field label="Drive link (files, receipts, sheets)" htmlFor="sub-drive"><input id="sub-drive" type="url" className="field h-11" placeholder="https://drive.google.com/…" value={drive} onChange={(e) => setDrive(e.target.value)} /></Field>
          {kind.fields.map((f) => <FieldInput key={f.key} def={f} value={fields[f.key]} disabled={false} onChange={(v) => setFields((x) => ({ ...x, [f.key]: v }))} />)}
        </div>
        {kind.hasItems && (
          <div>
            <p className="label">Items</p>
            <div className="relative overflow-x-auto rounded-md border border-mist">
              <table className="w-full min-w-[600px] text-sm">
                <thead><tr className="bg-haze text-left">
                  {['Particulars', 'Establishment', 'Qty', 'Unit price', ''].map((h, i) => <th key={i} scope="col" className="px-3 py-2 text-[13px] font-semibold text-ink">{h || <span className="sr-only">Delete</span>}</th>)}
                </tr></thead>
                <tbody>
                  {items.map((it, i) => (
                    <tr key={it._id} className="border-t border-mist">
                      <td className="p-1.5"><input className="field h-10" aria-label={`Particulars, row ${i + 1}`} value={String(it.particulars ?? '')} onChange={(e) => setItem(it._id, 'particulars', e.target.value)} /></td>
                      <td className="p-1.5"><input className="field h-10" aria-label={`Establishment, row ${i + 1}`} value={String(it.establishment ?? '')} onChange={(e) => setItem(it._id, 'establishment', e.target.value)} /></td>
                      <td className="w-24 p-1.5"><input className="field num h-10 text-right" inputMode="decimal" aria-label={`Quantity, row ${i + 1}`} value={String(it.qty ?? '')} onChange={(e) => setItem(it._id, 'qty', e.target.value.replace(/[^0-9.]/g, ''))} /></td>
                      <td className="w-32 p-1.5"><input className="field num h-10 text-right" inputMode="decimal" aria-label={`Unit price, row ${i + 1}`} value={String(it.unitPrice ?? '')} onChange={(e) => setItem(it._id, 'unitPrice', e.target.value.replace(/[^0-9.]/g, ''))} /></td>
                      <td className="w-12 p-1.5 text-center"><button type="button" className="grid size-10 place-items-center rounded-md text-rose hover:bg-rose-50" aria-label={`Delete row ${i + 1}`} onClick={() => setItems((xs) => xs.filter((x) => x._id !== it._id))}><IconTrash size={16} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-navy-600 hover:underline" onClick={() => setItems((xs) => [...xs, { _id: rowId() }])}><IconPlus size={14} /> Add item</button>
              <p className="num text-sm text-steel">Total: <span className="font-semibold text-ink">{formatMoney(sum(items.map((it) => product(it.qty, it.unitPrice))))}</span></p>
            </div>
          </div>
        )}
        <Field label="Notes" htmlFor="sub-notes"><textarea id="sub-notes" className="field min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <ErrorNote>{error}</ErrorNote>
      </div>
    </Modal>
  )
}
