// Summary page (brand mockup "Desktop - 1"): current balance, links, and counts per form and member.

import { useState } from 'react'
import { Link } from 'react-router'
import { formatMoney } from '../../shared/compute'
import { FORM_GROUP_ORDER, FORM_MAP, GROUP_LABELS } from '../../shared/forms'
import { STATUSES } from '../../shared/org'
import { visibleFormTypes } from '../../shared/permissions'
import type { SummaryCounts, SummaryResponse } from '../../shared/types'
import { fmtDate, fmtMonth } from '../lib/format'
import { useRefData, useUser } from '../lib/session'
import { useFetch } from '../lib/useFetch'
import { OrgChartModal } from '../components/OrgChart'
import { Card, EmptyState, LinkSlot, Spinner } from '../components/ui'
import { IconBag, IconOrg } from '../components/Icons'

export function SummaryPage() {
  const user = useUser()
  const { settings, people } = useRefData()
  const { data, error, loading } = useFetch<SummaryResponse>('/summary')
  const [org, setOrg] = useState(false)

  if (loading && !data) return <Spinner label="Loading summary" />
  if (error || !data) return <Card><EmptyState title="The summary couldn’t load">{error}</EmptyState></Card>

  const seesBalance = data.counts.some((c) => c.type === 'mft')
  const groups = FORM_GROUP_ORDER.map((g) => ({ g, items: data.counts.filter((c) => FORM_MAP[c.type].group === g) })).filter((x) => x.items.length)

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Summary</h1>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {seesBalance ? (
          <Card className="p-6 sm:p-8">
            <div className="flex items-center gap-4">
              <IconBag size={56} className="shrink-0 text-navy" />
              <h2 className="text-[30px] leading-tight font-bold sm:text-[40px]">Current Balance</h2>
            </div>
            {data.balance ? (
              <>
                <p className="num mt-4 font-display text-[44px] leading-none font-bold tracking-tight text-ember sm:text-[64px]">
                  {formatMoney(data.balance.value)}
                </p>
                <p className="mt-4 text-sm text-slate">
                  Closing net worth from the{' '}
                  <Link to={`/f/${data.balance.form_id}`} className="font-medium text-navy-600 underline decoration-mist underline-offset-4 hover:decoration-navy-600">
                    {fmtMonth(data.balance.month)} Monthly Financial Transaction Form
                  </Link>.
                </p>
              </>
            ) : (
              <p className="mt-5 text-[15px] text-steel">
                No monthly ledger yet. The balance appears once a{' '}
                <Link to="/forms/mft" className="font-semibold text-navy-600 underline">Monthly Financial Transaction Form</Link> is started.
              </p>
            )}
          </Card>
        ) : (
          <Card className="p-6 sm:p-8">
            <h2 className="text-[30px] font-bold">{user.committee}</h2>
            <ul className="mt-4 space-y-2 text-[15px]">
              {visibleFormTypes(user).filter((t) => FORM_MAP[t].owner === user.committee).map((t) => (
                <li key={t}><Link to={`/forms/${t}`} className="font-semibold text-navy-600 underline decoration-mist underline-offset-4 hover:decoration-navy-600">{FORM_MAP[t].name}</Link></li>
              ))}
              <li><Link to="/inputs" className="font-semibold text-navy-600 underline decoration-mist underline-offset-4 hover:decoration-navy-600">Send lists, quotations or requests to Finance</Link></li>
            </ul>
          </Card>
        )}

        <Card className="p-6 sm:p-7">
          <h2 className="text-[30px] font-bold sm:text-[36px]">Links</h2>
          <ul className="mt-3 space-y-2 text-[15px]">
            {settings.links.map((l) => (
              <li key={l.id}><LinkSlot url={l.url} label={l.label} /></li>
            ))}
            <li>
              <button type="button" onClick={() => setOrg(true)} className="inline-flex items-center gap-1.5 text-navy-600 underline decoration-mist underline-offset-4 hover:decoration-navy-600">
                Org chart <IconOrg size={15} />
              </button>
            </li>
          </ul>
        </Card>
      </div>

      {data.myQueue.length > 0 && (
        <Card className="overflow-hidden">
          <div className="flex items-center gap-3 border-b border-mist px-6 py-4">
            <span className="num grid size-8 place-items-center rounded-full bg-ember font-display text-sm font-bold text-white">{data.myQueue.length}</span>
            <h2 className="text-xl font-bold">Waiting on your sign-off</h2>
          </div>
          <ul className="divide-y divide-mist">
            {data.myQueue.map((f) => (
              <li key={f.id}>
                <Link to={`/f/${f.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-6 py-3.5 hover:bg-canvas">
                  <span className="w-28 shrink-0 text-sm font-semibold text-navy-600">{FORM_MAP[f.type].short}</span>
                  <span className="min-w-0 flex-1 font-medium text-ink">{f.title}</span>
                  <span className="text-sm text-slate">Submitted {fmtDate(f.submitted_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {data.pendingSubmissions > 0 && (
        <Link to="/inputs" className="block rounded-[var(--radius-card)] border border-dashed border-navy-600/40 bg-white px-6 py-4 text-[15px] text-steel hover:border-navy-600">
          <span className="font-semibold text-navy">{data.pendingSubmissions} committee input{data.pendingSubmissions > 1 ? 's' : ''}</span> waiting for Finance to receive.
        </Link>
      )}

      {groups.map(({ g, items }) => (
        <section key={g} aria-labelledby={`grp-${g}`}>
          <h2 id={`grp-${g}`} className="mb-3 text-lg font-bold text-steel">{GROUP_LABELS[g]}</h2>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-2">
            {items.map((c) => <CountCard key={c.type} c={c} />)}
          </div>
        </section>
      ))}

      <OrgChartModal open={org} onClose={() => setOrg(false)} people={people} />
    </div>
  )
}

function CountCard({ c }: { c: SummaryCounts }) {
  const def = FORM_MAP[c.type]
  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h3 className="text-[22px] font-bold sm:text-[26px]">
          <Link to={`/trackers?type=${c.type}`} className="hover:underline">{def.name}</Link>
        </h3>
        <p className="num shrink-0 text-sm text-slate">Total forms: <span className="font-semibold text-ink">{c.total}</span></p>
      </div>
      {c.total === 0 ? (
        <p className="rounded-md border border-mist px-4 py-4 text-sm text-slate">
          No {def.short} yet. <Link to={`/forms/${c.type}`} className="font-semibold text-navy-600 underline">Start one</Link>
        </p>
      ) : (
        <div className="relative overflow-x-auto rounded-md border border-navy/30">
          <table className="w-full min-w-[460px] table-fixed text-sm sm:min-w-0">
            <colgroup><col className="w-[28%]" />{STATUSES.map((s) => <col key={s} />)}</colgroup>
            <thead>
              <tr className="border-b border-navy/20 text-left align-bottom">
                <th scope="col" className="px-3 py-2.5 text-[13px] leading-tight font-normal text-ink">{def.owner} member assigned</th>
                {STATUSES.map((s) => <th key={s} scope="col" className="px-1 py-2.5 text-center text-[12px] leading-tight font-normal text-ink">{s}</th>)}
              </tr>
            </thead>
            <tbody>
              {c.byAssignee.map((a) => (
                <tr key={String(a.assignee_id)} className="border-b border-mist last:border-0">
                  <th scope="row" className="truncate px-3 py-2.5 text-left font-medium text-ink" title={a.name}>{a.name}</th>
                  {STATUSES.map((s) => (
                    <td key={s} className="num px-1 py-2.5 text-center">
                      {a.byStatus[s] ? (
                        <Link to={`/trackers?type=${c.type}&status=${encodeURIComponent(s)}`} className="inline-block min-w-7 rounded px-1.5 font-semibold text-navy hover:bg-haze"
                          aria-label={`${a.byStatus[s]} ${s} for ${a.name}`}>{a.byStatus[s]}</Link>
                      ) : <span className="text-fog">0</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
