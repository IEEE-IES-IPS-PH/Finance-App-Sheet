// Small UI kit styled to the brand mockups.

import {
  createContext, useCallback, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import type { Status } from '../../shared/org'
import { IconAlert, IconCheck, IconExternal, IconX } from './Icons'

/* ---------- Buttons ---------- */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-navy text-white hover:bg-[#15305a] active:bg-[#112848] shadow-sm',
  accent: 'bg-ember text-white hover:bg-[#c25600] shadow-sm',
  secondary: 'bg-white text-navy border border-navy hover:bg-canvas',
  ghost: 'text-navy hover:bg-haze',
  danger: 'bg-white text-rose border border-rose/60 hover:bg-rose-50',
}

export function Button({
  variant = 'primary', size = 'md', className = '', busy, children, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md'; busy?: boolean }) {
  const sz = size === 'sm' ? 'h-9 px-3 text-sm gap-1.5' : 'h-11 px-4 text-sm gap-2'
  return (
    <button
      type="button"
      className={`inline-flex shrink-0 items-center justify-center rounded-md font-display font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${sz} ${VARIANTS[variant]} ${className}`}
      disabled={busy || rest.disabled}
      aria-busy={busy || undefined}
      {...rest}
    >
      {busy && <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {children}
    </button>
  )
}

/* ---------- Cards ---------- */
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[var(--radius-card)] bg-white shadow-[var(--shadow-card)] ${className}`}>{children}</section>
}

/** Card with the navy title bar used on the form screens. */
export function PanelCard({ title, actions, children, className = '', id }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`overflow-hidden rounded-[var(--radius-card)] bg-white shadow-[var(--shadow-card)] ${className}`}>
      <header className="flex min-h-14 items-center justify-between gap-3 bg-navy px-5 py-3 sm:px-6">
        <h2 className="font-display text-lg font-bold text-white">{title}</h2>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  )
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 text-[15px] text-slate">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/* ---------- Status ---------- */
const STATUS_STYLE: Record<Status, string> = {
  'To be Filled': 'bg-haze text-steel',
  Ongoing: 'bg-[#E4ECFD] text-navy-600',
  'For Approval': 'bg-[#FEF1D2] text-[#7A4B00]',
  'For Revision': 'bg-rose-50 text-rose',
  Approved: 'bg-navy text-white',
}

export function StatusBadge({ status, className = '' }: { status: Status; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]} ${className}`}>
      {status === 'Approved' ? <IconCheck size={12} /> : <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {status}
    </span>
  )
}

/* ---------- Links & placeholders ---------- */
/** A real link when the URL exists; otherwise a labelled placeholder (never a dead href="#"). */
export function LinkSlot({ url, label, className = '' }: { url?: string | null; label: string; className?: string }) {
  if (url) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 text-navy-600 underline decoration-mist underline-offset-4 hover:decoration-navy-600 ${className}`}>
        {label}
        <IconExternal size={14} />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    )
  }
  return (
    <span className={`flex flex-col ${className}`} title="An admin can add this link in Settings">
      <span className="text-steel">{label}</span>
      <span className="text-xs text-slate">Not added yet</span>
    </span>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <p className="font-display text-base font-bold text-navy">{title}</p>
      {children && <p className="mt-1 max-w-md text-sm text-slate">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate" role="status">
      <span className="size-5 animate-spin rounded-full border-2 border-navy border-t-transparent" aria-hidden />
      {label}…
    </div>
  )
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="flex items-start gap-2 rounded-md border border-rose/30 bg-rose-50 px-3 py-2 text-sm text-rose">
      <IconAlert size={18} className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  )
}

/* ---------- Form controls ---------- */
export function Field({ label, children, hint, htmlFor }: { label: string; children: ReactNode; hint?: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate">{hint}</p>}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-steel">
      <span className="relative inline-flex">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-5 w-9 rounded-full bg-mist transition-colors peer-checked:bg-navy peer-focus-visible:ring-2 peer-focus-visible:ring-navy-600 peer-focus-visible:ring-offset-2" />
        <span className="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
      </span>
      {label}
    </label>
  )
}

/* ---------- Modal ---------- */
export function Modal({
  open, onClose, title, children, footer, wide,
}: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const el = ref.current
    const focusables = () => el ? [...el.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled')) : []
    const first = focusables().find((x) => x.dataset.autofocus !== undefined) ?? focusables()[1] ?? focusables()[0]
    first?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose() }
      if (e.key === 'Tab') {
        const f = focusables()
        if (!f.length) return
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus()
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-xl bg-white shadow-[var(--shadow-pop)] sm:rounded-xl ${wide ? 'sm:max-w-4xl' : 'sm:max-w-lg'}`}>
        <div className="flex items-center justify-between gap-4 border-b border-mist px-6 py-4">
          <h2 id={titleId} className="text-xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-md text-slate hover:bg-haze" aria-label="Close">
            <IconX />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-mist bg-canvas/60 px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

/* ---------- Toasts ---------- */
interface Toast { id: number; text: string; tone: 'ok' | 'error'; action?: { label: string; run: () => void } }
const ToastCtx = createContext<(text: string, opts?: { tone?: 'ok' | 'error'; action?: Toast['action'] }) => void>(() => undefined)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const push = useCallback((text: string, opts?: { tone?: 'ok' | 'error'; action?: Toast['action'] }) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-2), { id, text, tone: opts?.tone ?? 'ok', action: opts?.action }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), opts?.action ? 7000 : 4500)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-[60] flex flex-col items-end gap-2 sm:left-auto" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`pointer-events-auto flex max-w-sm animate-toast-in items-center gap-3 rounded-lg px-4 py-3 text-sm text-white shadow-[var(--shadow-pop)] ${t.tone === 'error' ? 'bg-rose' : 'bg-ink'}`}>
            {t.tone === 'ok' ? <IconCheck size={18} className="shrink-0 text-gold" /> : <IconAlert size={18} className="shrink-0" />}
            <span>{t.text}</span>
            {t.action && (
              <button type="button" className="ml-1 rounded px-2 py-1 font-semibold text-gold underline-offset-2 hover:underline"
                onClick={() => { t.action!.run(); setToasts((x) => x.filter((y) => y.id !== t.id)) }}>
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)
