import { useState, type FormEvent } from 'react'
import { describeUser } from '../../shared/org'
import { api } from '../lib/api'
import { useSession, useUser } from '../lib/session'
import { useFetch } from '../lib/useFetch'
import { SignaturePad } from '../components/SignaturePad'
import { SignatureUpload } from '../components/SignatureUpload'
import { Button, Card, ErrorNote, Field, PageHeader, useToast } from '../components/ui'

export function ProfilePage() {
  const user = useUser()
  const { refreshUser } = useSession()
  const toast = useToast()
  const sig = useFetch<{ signature: string | null }>('/me/signature')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<'upload' | 'draw'>('upload')
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwError, setPwError] = useState('')
  const [pwBusy, setPwBusy] = useState(false)

  async function saveSignature(dataUrl: string | null) {
    setBusy(true)
    try {
      await api.put('/me/signature', { signature: dataUrl })
      await sig.reload()
      await refreshUser()
      toast(dataUrl ? 'Signature saved' : 'Signature removed')
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not save', { tone: 'error' }) }
    setBusy(false)
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault()
    if (pw.next !== pw.confirm) return setPwError('The new passwords don’t match.')
    setPwBusy(true)
    setPwError('')
    try {
      await api.post('/me/password', { current: pw.current, next: pw.next })
      setPw({ current: '', next: '', confirm: '' })
      toast('Password changed')
    } catch (err) { setPwError(err instanceof Error ? err.message : 'Could not change it') }
    setPwBusy(false)
  }

  return (
    <div>
      <PageHeader title="Your profile" description={`${user.name}, ${user.position || describeUser(user)}. You sign in as ${user.email}.`} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="p-6">
          <h2 className="text-lg font-bold">Signature</h2>
          <p className="mt-1 mb-4 text-sm text-slate">Stamped on the PDF when you submit or sign off a form, with your name, position and the date. Upload a scan or export of your signature, or draw one here.</p>
          {sig.data?.signature && (
            <div className="mb-5 flex flex-wrap items-center gap-4 rounded-md bg-canvas p-4">
              <img src={sig.data.signature} alt="Your saved signature" className="h-14 w-auto max-w-[240px] object-contain" />
              <div className="text-sm">
                <p className="font-semibold text-ink">Saved signature</p>
                <button type="button" className="text-rose hover:underline" onClick={() => saveSignature(null)}>Remove</button>
              </div>
            </div>
          )}
          <div role="tablist" aria-label="How to add your signature" className="mb-4 inline-flex rounded-md bg-canvas p-1">
            {(['upload', 'draw'] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
                className={`h-9 rounded px-4 text-sm font-semibold ${mode === m ? 'bg-white text-navy shadow-sm' : 'text-slate hover:text-navy'}`}>
                {m === 'upload' ? 'Upload a file' : 'Draw it'}
              </button>
            ))}
          </div>
          <div role="tabpanel">
            {mode === 'upload' ? <SignatureUpload onSave={saveSignature} busy={busy} /> : <SignaturePad onSave={saveSignature} busy={busy} />}
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-bold">Change password</h2>
          <form onSubmit={changePassword} className="space-y-4">
            <Field label="Current password" htmlFor="p-cur"><input id="p-cur" type="password" className="field h-11" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
            <Field label="New password" htmlFor="p-new" hint="At least 10 characters."><input id="p-new" type="password" className="field h-11" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
            <Field label="Type it again" htmlFor="p-conf"><input id="p-conf" type="password" className="field h-11" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
            <ErrorNote>{pwError}</ErrorNote>
            <Button type="submit" busy={pwBusy}>Change password</Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
