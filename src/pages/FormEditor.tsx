// One form: details, entries, totals, the approval pipeline, sign-offs, history and PDF.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { formatMoney, formatNumber, type FormData, type Row } from '../../shared/compute'
import { FORM_MAP, GROUP_LABELS, deriveTitle, describeChain, isFormType, validate, type FormDef } from '../../shared/forms'
import { STATUSES, describeUser, type Status } from '../../shared/org'
import type { FormListItem, FormRecord, HistoryEntry } from '../../shared/types'
import { api, ApiError } from '../lib/api'
import { fmtDate, fmtDateTime, fmtTime, relative, yearOf } from '../lib/format'
import { useRefData, useUser } from '../lib/session'
import { useFetch } from '../lib/useFetch'
import { EntryTable } from '../components/EntryTable'
import { FieldInput } from '../components/FieldInput'
import { Pipeline } from '../components/Pipeline'
import { Button, Card, EmptyState, ErrorNote, Field, Modal, PanelCard, Spinner, StatusBadge, useToast } from '../components/ui'
import { IconAlert, IconCheck, IconHistory, IconPdf, IconSend, IconTrash, IconUndo } from '../components/Icons'

type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error'
type Pending = Partial<{ data: FormData; event_id: number | null; assignee_id: number | null; filled_by_id: number | null; drive_url: string; checklist: Record<string, boolean> }>

const changed = () => window.dispatchEvent(new CustomEvent('forms:changed'))

export function FormEditorPage() {
  const { id } = useParams()
  const { data: rec, setData: setRec, error, loading } = useFetch<FormRecord>(`/forms/${id}`)
  if (loading && !rec) return <Spinner label="Loading form" />
  if (error || !rec) return <Card><EmptyState title="This form couldn’t be opened">{error}</EmptyState></Card>
  if (!isFormType(rec.type)) return null
  return <Editor key={rec.id} initial={rec} onReplace={setRec} />
}

function Editor({ initial, onReplace }: { initial: FormRecord; onReplace: (r: FormRecord) => void }) {
  const def = FORM_MAP[initial.type]
  const user = useUser()
  const { people, events } = useRefData()
  const toast = useToast()
  const navigate = useNavigate()

  const [rec, setRecState] = useState(initial)
  const [draft, setDraftState] = useState<FormData>(initial.data)
  // Always build edits from the latest draft, even when several happen in one handler.
  const draftRef = useRef<FormData>(initial.data)
  const setDraft = useCallback((d: FormData) => { draftRef.current = d; setDraftState(d) }, [])
  const [save, setSave] = useState<{ state: SaveState; at?: Date; message?: string }>({ state: 'idle' })
  const [modal, setModal] = useState<null | 'submit' | 'approve' | 'revise' | 'status' | 'history' | 'delete'>(null)
  const [pdfBusy, setPdfBusy] = useState(false)

  const pending = useRef<Pending>({})
  const versionRef = useRef(initial.version)
  const saving = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  const setRec = useCallback((r: FormRecord, replaceDraft = true) => {
    setRecState(r)
    versionRef.current = r.version
    if (replaceDraft) setDraft(r.data)
    onReplace(r)
  }, [onReplace, setDraft])

  const flush = useCallback(async (): Promise<boolean> => {
    window.clearTimeout(timer.current)
    // wait for any save in flight, then send what is left
    while (saving.current) await new Promise((r) => setTimeout(r, 200))
    const payload = pending.current
    if (!Object.keys(payload).length) return true
    pending.current = {}
    saving.current = true
    setSave({ state: 'saving' })
    try {
      const r = await api.put<FormRecord>(`/forms/${initial.id}`, { ...payload, version: versionRef.current })
      versionRef.current = r.version
      const stillPending = Object.keys(pending.current).length > 0
      setRecState({ ...r, data: draftRef.current })
      setSave({ state: stillPending ? 'pending' : 'saved', at: new Date() })
      changed()
      return true
    } catch (e) {
      pending.current = { ...payload, ...pending.current }
      setSave({ state: 'error', message: e instanceof Error ? e.message : 'Could not save.' })
      if (e instanceof ApiError && e.status === 409) pending.current = {}
      return false
    } finally {
      saving.current = false
    }
  }, [initial.id])

  const queue = useCallback((patch: Pending, delay = 1200) => {
    pending.current = { ...pending.current, ...patch }
    setSave((s) => (s.state === 'saving' ? s : { state: 'pending' }))
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { void flush() }, delay)
  }, [flush])

  // Save on leave; warn if something is still pending.
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (Object.keys(pending.current).length) { e.preventDefault(); void flush() }
    }
    window.addEventListener('beforeunload', onUnload)
    return () => { window.removeEventListener('beforeunload', onUnload); if (Object.keys(pending.current).length) void flush() }
  }, [flush])

  const editable = rec.can.edit
  const canTouchMeta = user.committee === def.owner || user.is_admin
  const currency = (def.currencyField && draft.fields[def.currencyField] === 'USD' ? 'USD' : 'PHP') as 'PHP' | 'USD'

  const setField = (key: string, v: unknown) => {
    const cur = draftRef.current
    const next = { ...cur, fields: { ...cur.fields, [key]: v } }
    setDraft(next)
    queue({ data: next })
  }
  const setRows = (key: string, rows: Row[]) => {
    const cur = draftRef.current
    const next = { ...cur, tables: { ...cur.tables, [key]: rows } }
    setDraft(next)
    queue({ data: next })
  }

  // Linked forms for formRef fields (LoVE for reimbursements, LOV for AoA)
  const refType = def.headerSections.flatMap((s) => s.fields).find((f) => f.type === 'formRef')?.formRef
  const refs = useFetch<FormListItem[]>(refType ? `/forms?type=${refType}` : null)

  const owners = people.filter((p) => p.committee === def.owner)
  const summary = def.summary?.(draft) ?? []
  const problems = useMemo(() => validate(def, draft), [def, draft])
  const title = deriveTitle(def, draft)
  const event = events.find((e) => e.id === rec.event_id)
  const phase = def.group === 'post' ? 'POST-ACT' : def.group === 'bookkeeping' ? 'BOOKKEEPING' : 'PRE-ACT'
  const suggestedPath = `FINAL FILES / ${yearOf(event?.start_date ?? (draft.fields[def.dateFrom ?? ''] as string) ?? null)} / ${event?.name ?? 'EVENT NAME'} / ${phase}`

  async function act(path: string, body: object, ok: string) {
    if (!(await flush())) return false
    try {
      const r = await api.post<FormRecord>(`/forms/${rec.id}/${path}`, body)
      setRec(r)
      changed()
      toast(ok)
      return true
    } catch (e) {
      toast(e instanceof Error ? e.message : 'That didn’t work.', { tone: 'error' })
      return false
    }
  }

  async function importFromLov() {
    const lovId = draftRef.current.fields.lovRef
    if (!lovId) return toast('Pick the LOV to import from first.', { tone: 'error' })
    try {
      const lov = await api.get<FormRecord>(`/forms/${lovId}`)
      const existing = new Set((draftRef.current.tables.volunteers ?? []).map((r) => String(r.name ?? '').trim().toLowerCase()))
      const add = (lov.data.tables.volunteers ?? [])
        .filter((r) => !existing.has(String(r.name ?? '').trim().toLowerCase()))
        .map((r) => ({ _id: `${r._id}-aoa-${Date.now()}`, name: r.name, position: r.position, gcash: r.gcash, allowance: r.allowance }))
      setRows('volunteers', [...(draftRef.current.tables.volunteers ?? []), ...add])
      if (!draftRef.current.fields.activityTitle && lov.data.fields.activityTitle) setField('activityTitle', lov.data.fields.activityTitle)
      toast(add.length ? `Imported ${add.length} volunteer${add.length > 1 ? 's' : ''} from the LOV` : 'Everyone on that LOV is already listed')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not read the LOV.', { tone: 'error' })
    }
  }

  async function downloadPdf() {
    setPdfBusy(true)
    try {
      await flush()
      const { generatePdf } = await import('../pdf/generate')
      await generatePdf(def, { ...rec, data: draft, title })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not build the PDF.', { tone: 'error' })
    } finally {
      setPdfBusy(false)
    }
  }

  const step = rec.status === 'For Approval' ? def.chain[rec.step - 1] : null
  const comments = rec.signoffs.filter((s) => s.comment)

  return (
    <div className="space-y-6">
      {/* Title row */}
      <div>
        <nav aria-label="Breadcrumb" className="mb-2 text-sm text-slate">
          <Link to="/forms" className="hover:text-navy hover:underline">Forms</Link>
          <span aria-hidden> / </span>
          <span>{GROUP_LABELS[def.group]}</span>
          <span aria-hidden> / </span>
          <Link to={`/forms/${def.key}`} className="hover:text-navy hover:underline">{def.name}</Link>
        </nav>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold break-words sm:text-[28px]">{title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate">
              <StatusBadge status={rec.status} />
              <span>{def.short} no. {rec.id}</span>
              <SaveIndicator save={save} onRetry={() => void flush()} editable={editable} canTouchMeta={canTouchMeta} status={rec.status} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => setModal('history')}><IconHistory size={16} /> History</Button>
            {rec.can.delete && <Button variant="ghost" size="sm" onClick={() => setModal('delete')} className="text-rose hover:bg-rose-50"><IconTrash size={16} /> Delete</Button>}
          </div>
        </div>
      </div>

      {rec.status === 'For Revision' && rec.revision_note && (
        <div role="note" className="flex gap-3 rounded-[var(--radius-card)] border border-rose/30 bg-rose-50 px-5 py-4 text-sm text-rose">
          <IconUndo size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-display font-bold">Sent back for revision</p>
            <p className="mt-0.5 text-ink">{rec.revision_note}</p>
          </div>
        </div>
      )}

      {/* Pipeline + actions */}
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold">Approval</h2>
          <p className="text-sm text-slate">
            {rec.status === 'Approved' ? `Approved ${fmtDate(rec.approved_at)}` : step ? `Waiting on: ${step.label}` : rec.submitted_at ? `Last submitted ${fmtDate(rec.submitted_at)}` : 'Not yet submitted'}
          </p>
        </div>
        <Pipeline def={def} rec={rec} people={people} />
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-mist pt-5">
          {editable && (
            <Button onClick={() => setModal('submit')}>
              <IconSend size={16} /> {rec.status === 'For Revision' ? 'Resubmit' : 'Submit'} for {def.chain[0].label.toLowerCase()}
            </Button>
          )}
          {rec.can.approve && step && (
            <>
              <Button onClick={() => setModal('approve')}><IconCheck size={16} /> Sign off as {step.signLabel}</Button>
              <Button variant="danger" onClick={() => setModal('revise')}><IconUndo size={16} /> Send back for revision</Button>
            </>
          )}
          {rec.can.override && <Button variant="ghost" onClick={() => setModal('status')}>Set status by hand</Button>}
          {!editable && !rec.can.approve && rec.status !== 'Approved' && (
            <p className="text-sm text-slate">
              {rec.status === 'For Approval' ? `${step?.label ?? 'An approver'} signs next. You’ll see the result here.` : `Only ${def.owner} can edit this form.`}
            </p>
          )}
          <Button variant={rec.status === 'Approved' ? 'primary' : 'secondary'} className="sm:ml-auto" onClick={downloadPdf} busy={pdfBusy}>
            <IconPdf size={16} /> {rec.status === 'Approved' ? 'Generate PDF' : 'Preview draft PDF'}
          </Button>
        </div>
        {comments.length > 0 && (
          <details className="mt-4 rounded-md bg-canvas px-4 py-3 text-sm">
            <summary className="cursor-pointer font-display font-semibold text-navy">Comments ({comments.length})</summary>
            <ul className="mt-3 space-y-2.5">
              {comments.map((c) => (
                <li key={c.id} className={c.superseded ? 'opacity-70' : ''}>
                  <span className="font-semibold text-ink">{c.user_name}</span>
                  <span className="text-slate">, {c.step_label.toLowerCase()}, {fmtDateTime(c.created_at)}</span>
                  <p className="text-steel">{c.comment}</p>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Card>

      {/* Form details: event, who filled it, who's in charge, dates, Drive folder */}
      <Card className="p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-bold">Form details</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Event" htmlFor="m-event">
            <select id="m-event" className="field h-11" value={rec.event_id ?? ''} disabled={!editable}
              onChange={(e) => { const v = e.target.value ? Number(e.target.value) : null; setRecState({ ...rec, event_id: v }); queue({ event_id: v }, 300) }}>
              <option value="">{def.key === 'epf' || def.key === 'mft' ? 'Not tied to an event' : 'Select event…'}</option>
              {events.filter((e) => !e.archived || e.id === rec.event_id).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </Field>
          <Field label="Filled up by" htmlFor="m-filled">
            <select id="m-filled" className="field h-11" value={rec.filled_by_id ?? ''} disabled={!editable}
              onChange={(e) => { const v = e.target.value ? Number(e.target.value) : null; setRecState({ ...rec, filled_by_id: v }); queue({ filled_by_id: v }, 300) }}>
              <option value="">Select member…</option>
              {owners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label={`${def.owner} member assigned`} htmlFor="m-assignee">
            <select id="m-assignee" className="field h-11" value={rec.assignee_id ?? ''} disabled={!canTouchMeta}
              onChange={(e) => { const v = e.target.value ? Number(e.target.value) : null; setRecState({ ...rec, assignee_id: v }); queue({ assignee_id: v }, 300) }}>
              <option value="">Unassigned</option>
              {owners.map((p) => <option key={p.id} value={p.id}>{p.name} ({describeUser(p)})</option>)}
            </select>
          </Field>
          <div>
            <p className="label">Form submission date</p>
            <p className="num flex h-11 items-center text-sm text-ink">{fmtDate(rec.submitted_at)}</p>
          </div>
          <div>
            <p className="label">Approval date</p>
            <p className="num flex h-11 items-center text-sm text-ink">{fmtDate(rec.approved_at)}</p>
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <Field label="Drive folder (PDF + supporting documents)" htmlFor="m-drive" hint={<>Suggested: <span className="font-medium text-steel">{suggestedPath}</span></>}>
              <div className="flex gap-2">
                <input id="m-drive" type="url" className="field h-11" placeholder="https://drive.google.com/…" value={rec.drive_url} disabled={!canTouchMeta}
                  onChange={(e) => { setRecState({ ...rec, drive_url: e.target.value }); queue({ drive_url: e.target.value }, 900) }} />
                {rec.drive_url && /^https?:\/\//.test(rec.drive_url) && (
                  <a href={rec.drive_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center rounded-md px-3 text-sm font-medium text-navy-600 hover:bg-haze">Open</a>
                )}
              </div>
            </Field>
          </div>
        </div>
      </Card>

      {/* Header fields */}
      <PanelCard title={def.name}>
        <div className="divide-y divide-mist">
          {def.headerSections.map((section, si) => (
            <div key={si} className="px-5 py-5 sm:px-6">
              {section.title && <h3 className="mb-4 font-display text-[15px] font-bold text-navy">{section.title}</h3>}
              <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                {section.fields.map((f) => (
                  <FieldInput key={f.key} def={f} value={draft.fields[f.key]} onChange={(v) => setField(f.key, v)} disabled={!editable}
                    refOptions={f.type === 'formRef' ? (refs.data ?? []).filter((x) => x.id !== rec.id) : undefined} />
                ))}
              </div>
              {def.key === 'aoa' && section.fields.some((f) => f.key === 'lovRef') && editable && (
                <Button variant="secondary" size="sm" className="mt-4" onClick={importFromLov}>Import names from the LOV</Button>
              )}
            </div>
          ))}
        </div>
      </PanelCard>

      {/* Entry tables */}
      {def.tables.map((t) => (
        <PanelCard key={t.key} title={t.title}>
          <div className="p-4 sm:p-6">
            <EntryTable def={t} data={draft} disabled={!editable} currency={currency} onChange={(rows) => setRows(t.key, rows)} />
          </div>
        </PanelCard>
      ))}

      {/* Footer fields */}
      {def.footer && (
        <PanelCard title={def.footer.length === 1 ? def.footer[0].label : 'More details'}>
          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
            {def.footer.map((f) => <FieldInput key={f.key} def={{ ...f, label: f.label }} value={draft.fields[f.key]} onChange={(v) => setField(f.key, v)} disabled={!editable} />)}
          </div>
        </PanelCard>
      )}

      {/* Computed totals */}
      {summary.length > 0 && (
        <Card className="p-5 sm:p-6">
          <h2 className="mb-3 text-lg font-bold">Totals</h2>
          <dl className="divide-y divide-mist" aria-live="polite">
            {summary.map((l) => (
              <div key={l.label} className={`flex items-baseline justify-between gap-4 py-2.5 ${l.strong ? 'text-base' : 'text-sm'}`}>
                <dt className={l.strong ? 'font-display font-bold text-navy' : 'text-steel'}>{l.label}</dt>
                <dd className={`num font-semibold ${l.strong ? 'font-display text-xl font-bold text-navy' : 'text-ink'} ${l.value < 0 ? 'text-rose' : ''}`}>
                  {l.money ? formatMoney(l.value, currency) : formatNumber(l.value)}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      )}

      {/* Packet checklist + process steps from the requests PDF */}
      {(def.checklist || def.steps) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {def.checklist && (
            <Card className="p-5 sm:p-6">
              <h2 className="text-lg font-bold">Packet contents</h2>
              <p className="mt-1 mb-4 text-sm text-slate">Compile these, in this order, in the Drive folder.</p>
              <ul className="space-y-1">
                {def.checklist.map((item) => {
                  const checked = !!rec.checklist[item]
                  return (
                    <li key={item}>
                      <label className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 ${canTouchMeta ? 'hover:bg-canvas' : 'cursor-default'}`}>
                        <input type="checkbox" className="size-5 accent-[#1a3b6e]" checked={checked} disabled={!canTouchMeta}
                          onChange={(e) => { const c = { ...rec.checklist, [item]: e.target.checked }; setRecState({ ...rec, checklist: c }); queue({ checklist: c }, 300) }} />
                        <span className={checked ? 'text-slate line-through decoration-fog' : 'text-ink'}>{item}</span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            </Card>
          )}
          {def.steps && (
            <Card className="p-5 sm:p-6">
              <h2 className="mb-4 text-lg font-bold">How this form moves</h2>
              <ol className="space-y-2.5 text-sm text-steel">
                {def.steps.map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-haze font-display text-xs font-bold text-navy">{i + 1}</span>
                    <span className="pt-0.5">{s}</span>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>
      )}

      {/* Modals */}
      <SubmitModal open={modal === 'submit'} onClose={() => setModal(null)} def={def} problems={problems} hasSignature={user.has_signature}
        onConfirm={(comment) => act('submit', { comment }, `Submitted for ${def.chain[0].label.toLowerCase()}`)} />
      <SignModal open={modal === 'approve'} onClose={() => setModal(null)} label={step?.signLabel ?? ''} hasSignature={user.has_signature}
        onConfirm={(comment) => act('approve', { comment }, `Signed off as ${step?.signLabel}`)} />
      <ReviseModal open={modal === 'revise'} onClose={() => setModal(null)} onConfirm={(comment) => act('revise', { comment }, 'Sent back for revision')} />
      <StatusModal open={modal === 'status'} onClose={() => setModal(null)} def={def} rec={rec}
        onConfirm={(status, step, comment) => act('status', { status, step, comment }, `Status set to ${status}`)} />
      <HistoryModal open={modal === 'history'} onClose={() => setModal(null)} formId={rec.id} canRestore={editable}
        onRestored={(r) => { setRec(r); changed(); toast('Version restored') }} />
      <Modal open={modal === 'delete'} onClose={() => setModal(null)} title="Delete this form?"
        footer={<>
          <Button variant="ghost" onClick={() => setModal(null)}>Keep it</Button>
          <Button variant="danger" onClick={async () => {
            try { await api.del(`/forms/${rec.id}`); changed(); toast('Form deleted'); navigate(`/forms/${def.key}`) } catch (e) { toast(e instanceof Error ? e.message : 'Could not delete', { tone: 'error' }) }
          }}>Delete form</Button>
        </>}>
        <p className="text-sm text-steel">“{title}” will disappear from the tracker and summary counts. Its history is kept in the database.</p>
      </Modal>
    </div>
  )
}

function SaveIndicator({ save, onRetry, editable, canTouchMeta, status }: {
  save: { state: SaveState; at?: Date; message?: string }; onRetry: () => void; editable: boolean; canTouchMeta: boolean; status: Status
}) {
  if (!canTouchMeta) return <span className="text-slate">View only</span>
  if (!editable && save.state === 'idle') {
    return <span className="text-slate">{status === 'Approved' ? 'Locked after approval' : 'Locked while it’s being signed off'}</span>
  }
  return (
    <span aria-live="polite" className="inline-flex items-center gap-1.5">
      {save.state === 'saving' && <><span className="size-2 animate-pulse rounded-full bg-sky" aria-hidden /> Saving…</>}
      {save.state === 'pending' && <><span className="size-2 rounded-full bg-gold" aria-hidden /> Unsaved changes</>}
      {save.state === 'saved' && save.at && <><IconCheck size={14} className="text-navy-600" /> Saved {fmtTime(save.at)}</>}
      {save.state === 'idle' && <span>All changes save automatically</span>}
      {save.state === 'error' && (
        <span className="inline-flex items-center gap-1.5 text-rose">
          <IconAlert size={14} /> {save.message}
          {save.message?.includes('Reload')
            ? <button type="button" className="font-semibold underline" onClick={() => window.location.reload()}>Reload</button>
            : <button type="button" className="font-semibold underline" onClick={onRetry}>Retry</button>}
        </span>
      )}
    </span>
  )
}

function SignatureNotice({ hasSignature }: { hasSignature: boolean }) {
  return hasSignature
    ? <p className="rounded-md bg-canvas px-3 py-2 text-sm text-steel">Your saved signature, name and today’s date will be stamped on the PDF.</p>
    : <p className="rounded-md bg-[#FEF1D2] px-3 py-2 text-sm text-[#7A4B00]">You haven’t drawn a signature yet, so the PDF will show your name and the date only. <Link to="/profile" className="font-semibold underline">Draw one in your profile</Link>.</p>
}

function SubmitModal({ open, onClose, def, problems, hasSignature, onConfirm }: {
  open: boolean; onClose: () => void; def: FormDef; problems: string[]; hasSignature: boolean; onConfirm: (c: string) => Promise<boolean>
}) {
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Modal open={open} onClose={onClose} title={`Submit for ${def.chain[0].label.toLowerCase()}`}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button busy={busy} disabled={problems.length > 0} onClick={async () => { setBusy(true); if (await onConfirm(comment)) { setComment(''); onClose() } setBusy(false) }}>
          <IconSend size={16} /> Submit
        </Button>
      </>}>
      {problems.length > 0 ? (
        <div className="space-y-2">
          <ErrorNote>Fill these in before submitting:</ErrorNote>
          <ul className="list-disc space-y-1 pl-6 text-sm text-ink">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-steel">
            The form locks while it’s being checked. It needs {describeChain(def)}.
          </p>
          <SignatureNotice hasSignature={hasSignature} />
          <Field label="Note for the checker (optional)" htmlFor="sub-comment">
            <textarea id="sub-comment" className="field min-h-20" value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>
        </div>
      )}
    </Modal>
  )
}

function SignModal({ open, onClose, label, hasSignature, onConfirm }: { open: boolean; onClose: () => void; label: string; hasSignature: boolean; onConfirm: (c: string) => Promise<boolean> }) {
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Modal open={open} onClose={onClose} title={`Sign off as ${label}`}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button busy={busy} onClick={async () => { setBusy(true); if (await onConfirm(comment)) { setComment(''); onClose() } setBusy(false) }}><IconCheck size={16} /> Sign off</Button>
      </>}>
      <div className="space-y-4">
        <SignatureNotice hasSignature={hasSignature} />
        <Field label="Comment (optional)" htmlFor="sign-comment">
          <textarea id="sign-comment" className="field min-h-20" value={comment} onChange={(e) => setComment(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

function ReviseModal({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: (c: string) => Promise<boolean> }) {
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Modal open={open} onClose={onClose} title="Send back for revision"
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="danger" busy={busy} disabled={!comment.trim()} onClick={async () => { setBusy(true); if (await onConfirm(comment)) { setComment(''); onClose() } setBusy(false) }}>Send back</Button>
      </>}>
      <Field label="What needs to change?" htmlFor="rev-comment" hint="The preparer sees this at the top of the form. Earlier sign-offs are cleared when it’s resubmitted.">
        <textarea id="rev-comment" className="field min-h-28" value={comment} onChange={(e) => setComment(e.target.value)} data-autofocus />
      </Field>
    </Modal>
  )
}

function StatusModal({ open, onClose, def, rec, onConfirm }: {
  open: boolean; onClose: () => void; def: FormDef; rec: FormRecord; onConfirm: (s: Status, step: number, c: string) => Promise<boolean>
}) {
  const [status, setStatus] = useState<Status>(rec.status)
  const [step, setStep] = useState(Math.max(1, rec.step))
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Modal open={open} onClose={onClose} title="Set status by hand"
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button busy={busy} disabled={!comment.trim()} onClick={async () => { setBusy(true); if (await onConfirm(status, step, comment)) { setComment(''); onClose() } setBusy(false) }}>Set status</Button>
      </>}>
      <div className="space-y-4">
        <p className="text-sm text-steel">Use this to record approvals done outside the app (for example, signed by email) or to unlock an approved form. It’s logged in the history.</p>
        <Field label="Status" htmlFor="st-status">
          <select id="st-status" className="field h-11" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        {status === 'For Approval' && (
          <Field label="Waiting on" htmlFor="st-step">
            <select id="st-step" className="field h-11" value={step} onChange={(e) => setStep(Number(e.target.value))}>
              {def.chain.map((s, i) => <option key={s.label} value={i + 1}>{s.label}</option>)}
            </select>
          </Field>
        )}
        <Field label="Reason" htmlFor="st-reason">
          <textarea id="st-reason" className="field min-h-20" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="e.g. Signed by the President via email on Dec 3" />
        </Field>
      </div>
    </Modal>
  )
}

function HistoryModal({ open, onClose, formId, canRestore, onRestored }: { open: boolean; onClose: () => void; formId: number; canRestore: boolean; onRestored: (r: FormRecord) => void }) {
  const { data, loading, reload } = useFetch<HistoryEntry[]>(open ? `/forms/${formId}/history` : null)
  const [busy, setBusy] = useState<number | null>(null)
  const toast = useToast()
  return (
    <Modal open={open} onClose={onClose} title="Version history" wide>
      {loading && !data ? <Spinner /> : (
        <ol className="relative space-y-0 border-l-2 border-mist pl-5">
          {(data ?? []).map((h, i) => (
            <li key={h.id} className="relative pb-5">
              <span className={`absolute top-1 -left-[27px] size-3 rounded-full border-2 border-white ${i === 0 ? 'bg-ember' : 'bg-navy-600'}`} aria-hidden />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm"><span className="font-semibold text-ink">{h.user_name}</span> <span className="text-steel">{h.action.toLowerCase()}</span></p>
                <time className="text-xs text-slate" dateTime={h.created_at} title={fmtDateTime(h.created_at)}>{relative(h.created_at)}</time>
              </div>
              {h.summary && <p className="mt-0.5 text-sm text-steel">{h.summary}</p>}
              {canRestore && h.has_snapshot && i > 0 && (
                <button type="button" disabled={busy === h.id} className="mt-1 text-sm font-medium text-navy-600 hover:underline disabled:opacity-50"
                  onClick={async () => {
                    setBusy(h.id)
                    try { onRestored(await api.post<FormRecord>(`/forms/${formId}/restore/${h.id}`)); void reload() } catch (e) { toast(e instanceof Error ? e.message : 'Could not restore', { tone: 'error' }) }
                    setBusy(null)
                  }}>
                  Restore this version
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </Modal>
  )
}

