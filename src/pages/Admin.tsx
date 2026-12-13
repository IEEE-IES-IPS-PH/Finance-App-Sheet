// Accounts (admins) and Settings (admins + Head of Finance).

import { useState } from 'react'
import { COMMITTEES, ROLE_LABELS, describeUser, rolesFor, type Committee, type Role, type UserSummary } from '../../shared/org'
import type { LinkSetting, Settings } from '../../shared/types'
import { api } from '../lib/api'
import { useRefData, useUser } from '../lib/session'
import { useFetch } from '../lib/useFetch'
import { Button, Card, EmptyState, ErrorNote, Field, Modal, PageHeader, Spinner, useToast } from '../components/ui'
import { IconPlus, IconTrash } from '../components/Icons'

function tempPassword() {
  const words = ['navy', 'beam', 'photon', 'circuit', 'ledger', 'orange', 'signal', 'quartz', 'relay', 'vector']
  const a = new Uint32Array(3)
  crypto.getRandomValues(a)
  return `${words[a[0] % words.length]}-${words[a[1] % words.length]}-${(a[2] % 9000) + 1000}`
}

export function AccountsPage() {
  const me = useUser()
  const { reloadPeople } = useRefData()
  const { data, loading, error, reload } = useFetch<UserSummary[]>('/admin/users')
  const [editing, setEditing] = useState<Partial<UserSummary> | null>(null)
  const [issued, setIssued] = useState<{ email: string; password: string } | null>(null)
  const toast = useToast()

  const reset = async (u: UserSummary) => {
    const password = tempPassword()
    try {
      await api.post(`/admin/users/${u.id}/reset-password`, { tempPassword: password })
      setIssued({ email: u.email, password })
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not reset', { tone: 'error' }) }
  }

  return (
    <div>
      <PageHeader title="Accounts" description="Everyone who can sign in. Committee and role decide which forms they fill, sign or only view."
        actions={<Button onClick={() => setEditing({ committee: 'Finance', role: 'member' })}><IconPlus size={16} /> Add person</Button>} />
      <Card className="overflow-hidden">
        {loading && !data ? <Spinner /> : error ? <EmptyState title="Couldn’t load accounts">{error}</EmptyState> : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead><tr className="bg-haze/70 text-left">
                {['Name', 'Committee & role', 'Position', 'Signature', ''].map((h, i) => <th key={i} scope="col" className="px-5 py-3 text-[13px] font-semibold text-ink">{h || <span className="sr-only">Actions</span>}</th>)}
              </tr></thead>
              <tbody>
                {(data ?? []).map((u) => (
                  <tr key={u.id} className={`border-t border-mist ${u.active ? '' : 'opacity-60'}`}>
                    <td className="px-5 py-3"><p className="font-semibold text-ink">{u.name}{u.is_admin && <span className="ml-2 rounded bg-haze px-1.5 py-px text-[11px] font-medium text-navy">Admin</span>}{!u.active && <span className="ml-2 text-xs text-slate">Deactivated</span>}</p><p className="text-xs text-slate">{u.email}</p></td>
                    <td className="px-5 py-3 text-steel">{describeUser(u)}</td>
                    <td className="px-5 py-3 text-steel">{u.position || '—'}</td>
                    <td className="px-5 py-3 text-steel">{u.has_signature ? 'Saved' : <span className="text-fog">Not yet</span>}</td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(u)}>Edit</Button>
                      {u.id !== me.id && <Button variant="ghost" size="sm" onClick={() => reset(u)}>Reset password</Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && (
        <UserModal initial={editing} isSelf={editing.id === me.id} onClose={() => setEditing(null)}
          onSaved={(issuedPw) => { setEditing(null); void reload(); reloadPeople(); if (issuedPw) setIssued(issuedPw) }} />
      )}
      <Modal open={!!issued} onClose={() => setIssued(null)} title="Temporary password" footer={<Button onClick={() => setIssued(null)}>Done</Button>}>
        <p className="text-sm text-steel">Send this to <b>{issued?.email}</b> privately. They’ll be asked to choose their own password when they sign in.</p>
        <p className="num mt-4 rounded-md bg-canvas px-4 py-3 text-center font-display text-xl font-bold tracking-wide text-navy select-all">{issued?.password}</p>
        <p className="mt-2 text-xs text-slate">It won’t be shown again.</p>
      </Modal>
    </div>
  )
}

function UserModal({ initial, isSelf, onClose, onSaved }: { initial: Partial<UserSummary>; isSelf: boolean; onClose: () => void; onSaved: (issued?: { email: string; password: string }) => void }) {
  const [u, setU] = useState({ name: '', email: '', committee: 'Finance' as Committee, role: 'member' as Role, position: '', is_admin: false, active: true, ...initial })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: string, v: unknown) => setU((x) => ({ ...x, [k]: v }))
  async function save() {
    setBusy(true)
    setError('')
    try {
      if (initial.id) {
        await api.patch(`/admin/users/${initial.id}`, u)
        onSaved()
      } else {
        const password = tempPassword()
        await api.post('/admin/users', { ...u, tempPassword: password })
        onSaved({ email: u.email, password })
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save') }
    setBusy(false)
  }
  return (
    <Modal open onClose={onClose} title={initial.id ? `Edit ${initial.name}` : 'Add person'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button busy={busy} onClick={save}>{initial.id ? 'Save' : 'Add and get temporary password'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="u-name"><input id="u-name" className="field h-11" value={u.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="Email" htmlFor="u-email"><input id="u-email" type="email" className="field h-11" value={u.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="Committee" htmlFor="u-com">
          <select id="u-com" className="field h-11" value={u.committee} onChange={(e) => {
            const committee = e.target.value as Committee
            setU((x) => ({ ...x, committee, role: rolesFor(committee).includes(x.role) ? x.role : rolesFor(committee)[0] }))
          }}>{COMMITTEES.map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        <Field label="Role" htmlFor="u-role">
          <select id="u-role" className="field h-11" value={u.role} onChange={(e) => set('role', e.target.value)}>{rolesFor(u.committee).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select>
        </Field>
        <div className="sm:col-span-2"><Field label="Position (printed under signatures)" htmlFor="u-pos" hint="e.g. Head of Finance, Finance Co-Head, President"><input id="u-pos" className="field h-11" value={u.position} onChange={(e) => set('position', e.target.value)} /></Field></div>
        <label className="flex items-center gap-2 text-sm text-steel"><input type="checkbox" className="size-4 accent-[#1a3b6e]" checked={u.is_admin} disabled={isSelf} onChange={(e) => set('is_admin', e.target.checked)} /> Admin (manages accounts)</label>
        {initial.id && <label className="flex items-center gap-2 text-sm text-steel"><input type="checkbox" className="size-4 accent-[#1a3b6e]" checked={u.active} disabled={isSelf} onChange={(e) => set('active', e.target.checked)} /> Active (can sign in)</label>}
        <p className="text-xs text-slate sm:col-span-2">Approvals follow role: Co-Heads check forms, Heads sign for their committee, the President signs last.</p>
        <div className="sm:col-span-2"><ErrorNote>{error}</ErrorNote></div>
      </div>
    </Modal>
  )
}

export function SettingsPage() {
  const { settings } = useRefData()
  return <SettingsForm key={JSON.stringify(settings)} />
}

function SettingsForm() {
  const { settings, reloadSettings } = useRefData()
  const toast = useToast()
  const [links, setLinks] = useState<LinkSetting[]>(settings.links)
  const [accounts, setAccounts] = useState<Record<string, string>>(Object.fromEntries(Object.entries(settings.accounts).map(([k, v]) => [k, v.join('\n')])))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    setError('')
    try {
      const body: Partial<Settings> = {
        links,
        accounts: Object.fromEntries(Object.entries(accounts).map(([k, v]) => [k, v.split('\n').map((x) => x.trim()).filter(Boolean)])),
      }
      await api.put('/settings', body)
      reloadSettings()
      toast('Settings saved')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save') }
    setBusy(false)
  }

  return (
    <div>
      <PageHeader title="Settings" description="Links on the Summary page and the chart of accounts used in the ledgers."
        actions={<Button busy={busy} onClick={save}>Save settings</Button>} />
      <div className="space-y-6">
        <Card className="p-6">
          <h2 className="text-lg font-bold">Links</h2>
          <p className="mt-1 mb-4 text-sm text-slate">Shown on the Summary page. Write the label so people know what they’ll find before they click. A link without a URL shows as “Not added yet”.</p>
          <div className="space-y-3">
            {links.map((l, i) => (
              <div key={l.id} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_44px] sm:items-center">
                <input aria-label={`Label for link ${i + 1}`} className="field h-11" value={l.label} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <input aria-label={`URL for ${l.label}`} type="url" className="field h-11" placeholder="https://" value={l.url} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                <button type="button" className="grid size-11 place-items-center rounded-md text-rose hover:bg-rose-50" aria-label={`Remove ${l.label}`} onClick={() => setLinks(links.filter((_, j) => j !== i))}><IconTrash size={16} /></button>
              </div>
            ))}
          </div>
          <button type="button" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-navy-600 hover:underline"
            onClick={() => setLinks([...links, { id: `LINK-${Date.now().toString(36)}`, label: '', url: '' }])}>
            <IconPlus size={14} /> Add link
          </button>
        </Card>
        <Card className="p-6">
          <h2 className="text-lg font-bold">Chart of accounts</h2>
          <p className="mt-1 mb-4 text-sm text-slate">Sub-accounts suggested in the ledger forms, one per line. Paste the full list from the “AccountSheets” tab of the bookkeeping sheet (COA Philippines).</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Object.keys(accounts).map((k) => (
              <Field key={k} label={k} htmlFor={`acc-${k}`}>
                <textarea id={`acc-${k}`} className="field min-h-48 text-[13px]" value={accounts[k]} onChange={(e) => setAccounts({ ...accounts, [k]: e.target.value })} />
              </Field>
            ))}
          </div>
        </Card>
        <ErrorNote>{error}</ErrorNote>
      </div>
    </div>
  )
}
