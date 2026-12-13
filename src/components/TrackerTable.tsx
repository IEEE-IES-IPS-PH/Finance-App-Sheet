// The tracker list: status, dates, who's in charge, Drive link, headline total.

import { Link } from 'react-router'
import { formatMoney, formatNumber } from '../../shared/compute'
import { FORM_MAP } from '../../shared/forms'
import type { FormListItem } from '../../shared/types'
import { fmtDate } from '../lib/format'
import { StatusBadge } from './ui'
import { IconExternal } from './Icons'

export function TrackerTable({ items, showType }: { items: FormListItem[]; showType?: boolean }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[920px] text-sm">
        <thead>
          <tr className="border-b border-mist bg-haze/70 text-left">
            {['Form', ...(showType ? ['Type'] : []), 'Event', 'Assigned', 'Status', 'In charge now', 'Submitted', 'Approved', 'Total', 'Drive'].map((h) => (
              <th key={h} scope="col" className={`px-4 py-3 text-[13px] font-semibold text-ink ${h === 'Total' ? 'text-right' : ''}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((f) => {
            const def = FORM_MAP[f.type]
            const money = def.summary?.({ fields: {}, tables: {} }).find((l) => l.strong)?.money
            return (
              <tr key={f.id} className="border-b border-mist last:border-0 hover:bg-canvas/70">
                <td className="max-w-[260px] px-4 py-3">
                  <Link to={`/f/${f.id}`} className="font-semibold text-navy hover:underline">{f.title}</Link>
                  <p className="text-xs text-slate">Filled by {f.filled_by_name ?? 'nobody yet'}</p>
                </td>
                {showType && <td className="px-4 py-3 text-steel">{def.short}</td>}
                <td className="px-4 py-3 text-steel">{f.event_name ?? '—'}</td>
                <td className="px-4 py-3 text-steel">{f.assignee_name ?? 'Unassigned'}</td>
                <td className="px-4 py-3"><StatusBadge status={f.status} /></td>
                <td className="px-4 py-3 text-steel">{f.waiting_on ?? (f.status === 'Approved' ? 'Done' : 'Preparer')}</td>
                <td className="num px-4 py-3 whitespace-nowrap text-steel">{fmtDate(f.submitted_at)}</td>
                <td className="num px-4 py-3 whitespace-nowrap text-steel">{fmtDate(f.approved_at)}</td>
                <td className="num px-4 py-3 text-right whitespace-nowrap text-ink">{f.total === null ? '—' : money ? formatMoney(f.total) : formatNumber(f.total)}</td>
                <td className="px-4 py-3">
                  {f.drive_url ? (
                    <a href={f.drive_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-navy-600 hover:underline">
                      Folder <IconExternal size={13} /><span className="sr-only">(opens in a new tab)</span>
                    </a>
                  ) : <span className="text-xs text-fog">Not added</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
