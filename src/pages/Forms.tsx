// Forms index (grouped like the mockup sidebar) and the page for one form type.

import { Link, Navigate, useParams } from 'react-router'
import { FORM_GROUP_ORDER, FORM_MAP, FORMS, GROUP_LABELS, describeChain, isFormType } from '../../shared/forms'
import { canCreateForm, visibleFormTypes } from '../../shared/permissions'
import type { FormListItem } from '../../shared/types'
import { useCreateForm } from '../lib/useCreateForm'
import { useUser } from '../lib/session'
import { useFetch } from '../lib/useFetch'
import { TrackerTable } from '../components/TrackerTable'
import { Button, Card, EmptyState, PageHeader, Spinner } from '../components/ui'
import { IconPlus } from '../components/Icons'

export function FormsHomePage() {
  const user = useUser()
  const visible = new Set(visibleFormTypes(user))
  const { create, busy } = useCreateForm()
  return (
    <div>
      <PageHeader title="Forms" />
      <div className="space-y-6">
        {FORM_GROUP_ORDER.map((g) => {
          const items = FORMS.filter((f) => f.group === g && visible.has(f.key))
          if (!items.length) return null
          return (
            <Card key={g} className="overflow-hidden">
              <h2 className="border-b border-mist px-6 py-4 text-lg font-bold">{GROUP_LABELS[g]}</h2>
              <ul className="divide-y divide-mist">
                {items.map((f) => (
                  <li key={f.key} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4">
                    <div className="min-w-0 flex-1 basis-72">
                      <Link to={`/forms/${f.key}`} className="font-display text-base font-bold text-navy hover:underline">{f.name}</Link>
                      <p className="mt-0.5 text-sm text-slate">{f.blurb}</p>
                    </div>
                    {canCreateForm(user, f) && (
                      <Button variant="secondary" size="sm" busy={busy} onClick={() => create(f)}><IconPlus size={15} /> New</Button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

export function FormTypePage() {
  const { type = '' } = useParams()
  const user = useUser()
  const { create, busy } = useCreateForm()
  const valid = isFormType(type) && visibleFormTypes(user).includes(type)
  const { data, loading, error } = useFetch<FormListItem[]>(valid ? `/forms?type=${type}` : null)
  if (!valid) return <Navigate to="/forms" replace />
  const def = FORM_MAP[type]
  const canCreate = canCreateForm(user, def)
  return (
    <div>
      <PageHeader
        title={def.name}
        description={<>{def.blurb} After it’s submitted, it needs {describeChain(def)}.</>}
        actions={<>
          <Link to={`/trackers?type=${def.key}`} className="inline-flex h-11 items-center rounded-md px-4 font-display text-sm font-semibold text-navy hover:bg-haze">Open tracker</Link>
          {canCreate && <Button busy={busy} onClick={() => create(def)}><IconPlus size={16} /> New {def.short}</Button>}
        </>}
      />
      <Card className="overflow-hidden">
        {loading && !data ? <Spinner /> : error ? <EmptyState title="Couldn’t load the list">{error}</EmptyState> : data && data.length ? (
          <TrackerTable items={data} />
        ) : (
          <EmptyState title={`No ${def.short} yet`} action={canCreate ? <Button busy={busy} onClick={() => create(def)}><IconPlus size={16} /> New {def.short}</Button> : undefined}>
            {canCreate ? 'Start the first one. It saves as you type.' : `${def.owner} hasn’t started one yet.`}
          </EmptyState>
        )}
      </Card>
    </div>
  )
}
