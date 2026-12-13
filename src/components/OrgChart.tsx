// Organizational structure, built from the accounts in the app (no names are invented).

import { COMMITTEES, ROLE_LABELS, type Role } from '../../shared/org'
import type { PublicUser } from '../../shared/types'
import { Modal } from './ui'

const ORDER: Role[] = ['head', 'cohead', 'member']

export function OrgChartModal({ open, onClose, people }: { open: boolean; onClose: () => void; people: PublicUser[] }) {
  const president = people.filter((p) => p.role === 'president')
  const committees = COMMITTEES.filter((c) => c !== 'Executive')
  return (
    <Modal open={open} onClose={onClose} title="Organizational Structure" wide>
      <div className="flex flex-col items-center">
        <div className="min-w-56 rounded-lg bg-navy px-5 py-3 text-center text-white shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-white/80">President</p>
          <p className="font-display text-lg font-bold">{president.map((p) => p.name).join(', ') || 'Not added yet'}</p>
        </div>
        <div className="h-6 w-0.5 bg-mist" aria-hidden />
        <div className="h-px w-[80%] bg-mist" aria-hidden />
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {committees.map((c) => {
          const members = people.filter((p) => p.committee === c)
          return (
            <section key={c} className="rounded-lg border border-mist bg-canvas/50 p-3">
              <h3 className="mb-2 border-b border-mist pb-2 text-center text-base font-bold">{c}</h3>
              {ORDER.map((r) => {
                const list = members.filter((m) => m.role === r)
                if (!list.length && r !== 'head') return null
                return (
                  <div key={r} className="mb-2">
                    <p className="text-xs font-semibold text-slate">{ROLE_LABELS[r]}{list.length > 1 ? 's' : ''}</p>
                    {list.length ? (
                      <ul className="text-sm text-ink">{list.map((m) => <li key={m.id} className="py-0.5">{m.name}{m.position && m.position !== `${c} ${ROLE_LABELS[r]}` ? <span className="block text-xs text-slate">{m.position}</span> : null}</li>)}</ul>
                    ) : <p className="text-sm text-fog">Not added yet</p>}
                  </div>
                )
              })}
            </section>
          )
        })}
      </div>
      <p className="mt-5 text-xs text-slate">Built from active accounts. Admins add people and roles in Accounts.</p>
    </Modal>
  )
}
