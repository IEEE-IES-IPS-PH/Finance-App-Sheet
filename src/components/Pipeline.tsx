// The signature interaction: a form travels from its preparer to the President.
// The track fills with the logo's navy → orange beam as each sign-off lands.

import type { FormDef } from '../../shared/forms'
import { canActOnStep } from '../../shared/permissions'
import type { FormRecord, PublicUser, Signoff } from '../../shared/types'
import { fmtDateTime } from '../lib/format'
import { IconCheck, IconUndo } from './Icons'

type State = 'done' | 'current' | 'upcoming' | 'sentBack'

function pipelineStations(def: FormDef, rec: FormRecord) {
  const live = rec.signoffs.filter((s) => !s.superseded)
  const lastRevise = [...rec.signoffs].reverse().find((s) => s.action === 'revise' && !s.superseded)
  const stations = [{ label: 'Prepared', who: 'Preparer' }, ...def.chain.map((c) => ({ label: c.label, who: c.signLabel }))]
  return stations.map((st, i) => {
    const signoff: Signoff | undefined = [...live].reverse().find((s) => s.step === i && (s.action === 'submit' || s.action === 'approve'))
    let state: State = 'upcoming'
    if (rec.status === 'Approved') state = 'done'
    else if (signoff) state = 'done'
    if (rec.status === 'For Approval' && rec.step === i) state = 'current'
    if (i === 0 && ['To be Filled', 'Ongoing', 'For Revision'].includes(rec.status)) state = 'current'
    if (rec.status === 'For Revision' && lastRevise && lastRevise.step === i) state = 'sentBack'
    return { ...st, index: i, signoff, state, revise: state === 'sentBack' ? lastRevise : undefined }
  })
}

export function Pipeline({ def, rec, people }: { def: FormDef; rec: FormRecord; people: PublicUser[] }) {
  const stations = pipelineStations(def, rec)
  const n = stations.length - 1
  const doneCount = rec.status === 'Approved' ? n : rec.status === 'For Approval' ? rec.step - 1 + 0.5 : 0
  const progress = Math.max(0, Math.min(1, doneCount / n))

  const actors = (i: number) => {
    if (i === 0) return people.filter((p) => p.committee === def.owner).map((p) => p.name)
    const step = def.chain[i - 1]
    return people.filter((p) => canActOnStep({ ...p, is_admin: false }, step)).map((p) => p.name)
  }

  const cols = { gridTemplateColumns: `repeat(${stations.length}, minmax(0,1fr))` }
  const inset = `calc(100% / ${stations.length * 2})`

  return (
    <div>
      <div className="relative">
        {/* Track (desktop) */}
        <div className="pointer-events-none absolute top-[17px] hidden h-1.5 rounded-full bg-mist md:block" style={{ left: inset, right: inset }} aria-hidden>
          <div className="h-full rounded-full beam transition-[width] duration-500 ease-[var(--ease-soft)]" style={{ width: `${progress * 100}%` }} />
        </div>
        <ol className="relative grid gap-5 md:[grid-template-columns:var(--cols)] md:gap-2" style={{ ['--cols' as string]: cols.gridTemplateColumns }} aria-label="Approval progress">
          {stations.map((s) => {
            const names = actors(s.index)
            return (
              <li key={s.index} className="relative flex gap-3 md:flex-col md:items-center md:gap-0 md:text-center" aria-current={s.state === 'current' ? 'step' : undefined}>
                <span
                  className={`relative z-10 grid size-10 shrink-0 place-items-center rounded-full border-2 font-display text-sm font-bold ${
                    s.state === 'done' ? 'border-navy bg-navy text-white'
                      : s.state === 'current' ? 'border-orange bg-white text-ember ring-4 ring-orange/15'
                        : s.state === 'sentBack' ? 'border-rose bg-rose-50 text-rose'
                          : 'border-mist bg-white text-fog'
                  }`}
                >
                  {s.state === 'done' ? <IconCheck size={18} /> : s.state === 'sentBack' ? <IconUndo size={16} /> : s.index + 1}
                </span>
                <div className="min-w-0 md:mt-3 md:px-1">
                  <p className={`font-display text-sm font-bold ${s.state === 'upcoming' ? 'text-slate' : 'text-navy'}`}>{s.label}</p>
                  <p className="sr-only">
                    {s.state === 'done' ? 'Done' : s.state === 'current' ? 'Current step' : s.state === 'sentBack' ? 'Sent back for revision' : 'Not yet'}
                  </p>
                  {s.signoff && s.state === 'done' && (
                    <div className="mt-1 text-xs text-steel">
                      {s.signoff.signature && (
                        <img src={s.signoff.signature} alt={`Signature of ${s.signoff.user_name}`} className="mb-1 h-8 w-auto max-w-[140px] object-contain md:mx-auto" />
                      )}
                      <p className="font-medium text-ink">{s.signoff.user_name}</p>
                      <p>{fmtDateTime(s.signoff.created_at)}</p>
                    </div>
                  )}
                  {s.state === 'done' && !s.signoff && rec.status === 'Approved' && <p className="mt-1 text-xs text-slate">Set by status change</p>}
                  {s.state === 'current' && (
                    <p className="mt-1 text-xs text-ember">
                      {s.index === 0
                        ? rec.status === 'For Revision' ? 'Revise and resubmit' : 'Being filled up'
                        : `Waiting on ${names.length ? names.slice(0, 2).join(', ') + (names.length > 2 ? ` +${names.length - 2}` : '') : `a ${s.who}`}`}
                    </p>
                  )}
                  {s.state === 'sentBack' && s.revise && <p className="mt-1 text-xs text-rose">Sent back by {s.revise.user_name}</p>}
                </div>
              </li>
            )
          })}
        </ol>
      </div>
      {/* Phone: simple progress bar instead of the horizontal track */}
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-mist md:hidden" aria-hidden>
        <div className="h-full rounded-full beam transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  )
}
