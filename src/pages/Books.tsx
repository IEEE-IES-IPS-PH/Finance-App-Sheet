// Books: the bookkeeping side, kept separate from the pre/post-act forms.

import { Link } from 'react-router'
import { formatMoney, round2 } from '../../shared/compute'
import { FORM_MAP, type FormType } from '../../shared/forms'
import { canCreateForm, visibleFormTypes } from '../../shared/permissions'
import type { FormListItem } from '../../shared/types'
import { useUser } from '../lib/session'
import { useFetch } from '../lib/useFetch'
import { Button, Card, EmptyState, PageHeader, Spinner, StatusBadge } from '../components/ui'
import { IconPlus } from '../components/Icons'
import { useCreateForm } from '../lib/useCreateForm'

function Ledger({ type, label, figure, rows, sortKey }: { type: FormType; label: string; figure: string; rows: FormListItem[]; sortKey: (f: FormListItem) => string }) {
  const user = useUser()
  const def = FORM_MAP[type]
  const { create, busy } = useCreateForm()
  const sorted = [...rows].sort((a, b) => sortKey(b).localeCompare(sortKey(a)))
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mist px-6 py-4">
        <div>
          <h2 className="text-xl font-bold">{def.name}</h2>
          <p className="text-sm text-slate">{def.blurb}</p>
        </div>
        {canCreateForm(user, def) && <Button variant="secondary" size="sm" busy={busy} onClick={() => create(def)}><IconPlus size={15} /> New</Button>}
      </div>
      {sorted.length === 0 ? <EmptyState title={`No ${def.short.toLowerCase()} yet`} /> : (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="bg-haze/70 text-left">
                <th scope="col" className="px-6 py-3 text-[13px] font-semibold text-ink">{label}</th>
                <th scope="col" className="px-4 py-3 text-[13px] font-semibold text-ink">Status</th>
                <th scope="col" className="px-4 py-3 text-right text-[13px] font-semibold text-ink">{figure}</th>
                {type === 'mft' && <th scope="col" className="px-6 py-3 text-right text-[13px] font-semibold text-ink">Change vs. month before</th>}
              </tr>
            </thead>
            <tbody>
              {sorted.map((f, i) => {
                const prev = sorted[i + 1]
                const delta = type === 'mft' && prev && f.total !== null && prev.total !== null ? round2(f.total - prev.total) : null
                return (
                  <tr key={f.id} className="border-t border-mist hover:bg-canvas/70">
                    <td className="px-6 py-3"><Link to={`/f/${f.id}`} className="font-semibold text-navy hover:underline">{f.title}</Link></td>
                    <td className="px-4 py-3"><StatusBadge status={f.status} /></td>
                    <td className={`num px-4 py-3 text-right font-semibold ${f.total !== null && f.total < 0 ? 'text-rose' : 'text-ink'}`}>{f.total === null ? '—' : formatMoney(f.total)}</td>
                    {type === 'mft' && (
                      <td className={`num px-6 py-3 text-right ${delta === null ? 'text-fog' : delta < 0 ? 'text-rose' : 'text-navy-600'}`}>
                        {delta === null ? '—' : `${delta > 0 ? '+' : ''}${formatMoney(delta)}`}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

export function BooksPage() {
  const user = useUser()
  const types = visibleFormTypes(user)
  const mft = useFetch<FormListItem[]>(types.includes('mft') ? '/forms?type=mft' : null)
  const eft = useFetch<FormListItem[]>(types.includes('eft') ? '/forms?type=eft' : null)
  const frf = useFetch<FormListItem[]>(types.includes('frf') ? '/forms?type=frf' : null)
  if (mft.loading && !mft.data) return <Spinner label="Loading" />
  return (
    <div>
      <PageHeader title="Books" description="The newest monthly journal sets the current balance on the Summary page." />
      <div className="space-y-6">
        {types.includes('mft') && <Ledger type="mft" label="Month" figure="Closing net worth" rows={mft.data ?? []} sortKey={(f) => f.date ?? ''} />}
        {types.includes('eft') && <Ledger type="eft" label="Event" figure="Closing net worth" rows={eft.data ?? []} sortKey={(f) => f.date ?? f.created_at} />}
        {types.includes('frf') && <Ledger type="frf" label="Fundraising event" figure="Profit from cash" rows={frf.data ?? []} sortKey={(f) => f.date ?? f.created_at} />}
      </div>
    </div>
  )
}
