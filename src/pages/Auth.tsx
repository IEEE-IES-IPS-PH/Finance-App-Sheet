// Sign in, first-run setup and forced password change, on the brand's gradient split screen.

import { useState, type FormEvent, type ReactNode } from 'react'
import { COMMITTEES, ROLE_LABELS, rolesFor, type Committee, type Role } from '../../shared/org'
import { api } from '../lib/api'
import { useSession } from '../lib/session'
import { Button, ErrorNote, Field, Toggle } from '../components/ui'
import { IconEye, IconEyeOff } from '../components/Icons'

function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="relative hidden overflow-hidden beam-diagonal p-12 text-white lg:flex lg:flex-col">
        <p className="relative font-display text-4xl font-extrabold tracking-tight">IEEE</p>
        <div className="relative mt-auto mb-[18vh]">
          <p className="font-display text-5xl leading-[1.08] font-bold text-white">Finance Committee.</p>
          <p className="mt-3 text-2xl text-white/90">Tracker for your needs.</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[360px]">
          <div className="mb-8 flex items-center gap-3">
            <img src="/brand/logo.png" alt="IEEE IES-IPS Philippine Joint Chapter logo" className="w-[72px]" />
            <span className="font-display text-lg font-semibold text-ink">IEEE IES-IPS PH</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

function PasswordInput({ id, value, onChange, autoComplete, placeholder }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} className="field h-11 pr-11" value={value} onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete} placeholder={placeholder} required />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate hover:text-navy"
        aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
        {show ? <IconEyeOff size={18} /> : <IconEye size={18} />}
      </button>
    </div>
  )
}

export function LoginPage() {
  const { refreshUser } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showHelp, setShowHelp] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.post('/auth/login', { email, password, remember })
      await refreshUser()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame>
      <h1 className="mb-6 text-[22px] font-bold text-ink">Nice to see you again</h1>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" className="field h-11" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" placeholder="you@example.com" required />
        </Field>
        <Field label="Password" htmlFor="password">
          <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" placeholder="Enter password" />
        </Field>
        <div className="flex items-center justify-between gap-3">
          <Toggle checked={remember} onChange={setRemember} label="Remember me" />
          <button type="button" className="text-sm font-medium text-navy-600 hover:underline" onClick={() => setShowHelp((s) => !s)} aria-expanded={showHelp}>
            Forgot password?
          </button>
        </div>
        {showHelp && (
          <p className="rounded-md bg-canvas px-3 py-2 text-sm text-steel">
            Ask an admin (usually the Head of Finance) to reset it from <b>Accounts</b>. You’ll get a temporary password to change on your next sign-in.
          </p>
        )}
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" className="w-full" busy={busy}>Sign in</Button>
      </form>
      <p className="mt-8 border-t border-mist pt-5 text-center text-sm text-slate">
        Don’t have an account? Ask your committee head or the Finance admin to add you.
      </p>
    </AuthFrame>
  )
}

export function SetupPage() {
  const { refreshUser } = useSession()
  const [form, setForm] = useState({ name: '', email: '', password: '', committee: 'Finance' as Committee, role: 'head' as Role, position: 'Head of Finance' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.post('/setup', form)
      await refreshUser()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame>
      <h1 className="text-[22px] font-bold text-ink">Set up the Finance app</h1>
      <p className="mt-1 mb-6 text-sm text-slate">Create the first account. It becomes the admin who adds everyone else.</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Your name" htmlFor="s-name"><input id="s-name" className="field h-11" value={form.name} onChange={(e) => set('name')(e.target.value)} required /></Field>
        <Field label="Email" htmlFor="s-email"><input id="s-email" type="email" className="field h-11" value={form.email} onChange={(e) => set('email')(e.target.value)} autoComplete="username" required /></Field>
        <Field label="Password" htmlFor="s-pass" hint="At least 10 characters.">
          <PasswordInput id="s-pass" value={form.password} onChange={set('password')} autoComplete="new-password" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Committee" htmlFor="s-com">
            <select id="s-com" className="field h-11" value={form.committee} onChange={(e) => {
              const committee = e.target.value as Committee
              setForm((f) => ({ ...f, committee, role: rolesFor(committee).includes(f.role) ? f.role : rolesFor(committee)[0] }))
            }}>
              {COMMITTEES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Role" htmlFor="s-role">
            <select id="s-role" className="field h-11" value={form.role} onChange={(e) => set('role')(e.target.value)}>
              {rolesFor(form.committee).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Position (printed on PDFs)" htmlFor="s-pos"><input id="s-pos" className="field h-11" value={form.position} onChange={(e) => set('position')(e.target.value)} /></Field>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" className="w-full" busy={busy}>Create admin account</Button>
      </form>
    </AuthFrame>
  )
}

export function ChangePasswordPage() {
  const { refreshUser, signOut, user } = useSession()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (next !== confirm) return setError('The new passwords don’t match.')
    setBusy(true)
    setError('')
    try {
      await api.post('/me/password', { current, next })
      await refreshUser()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame>
      <h1 className="text-[22px] font-bold text-ink">Choose your own password</h1>
      <p className="mt-1 mb-6 text-sm text-slate">Hi {user?.name.split(' ')[0]}, you signed in with a temporary password. Replace it to continue.</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Temporary password" htmlFor="c-cur"><PasswordInput id="c-cur" value={current} onChange={setCurrent} autoComplete="current-password" /></Field>
        <Field label="New password" htmlFor="c-new" hint="At least 10 characters."><PasswordInput id="c-new" value={next} onChange={setNext} autoComplete="new-password" /></Field>
        <Field label="Type it again" htmlFor="c-conf"><PasswordInput id="c-conf" value={confirm} onChange={setConfirm} autoComplete="new-password" /></Field>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" className="w-full" busy={busy}>Save password</Button>
        <button type="button" onClick={signOut} className="w-full text-sm text-slate hover:text-navy">Sign out</button>
      </form>
    </AuthFrame>
  )
}
