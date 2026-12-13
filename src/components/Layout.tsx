// App shell: collapsible sidebar (as in the brand mockups) and a drawer on phones.

import { useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { FORM_GROUP_ORDER, FORMS, GROUP_LABELS } from '../../shared/forms'
import { describeUser } from '../../shared/org'
import { canSeeAllSubmissions, visibleFormTypes } from '../../shared/permissions'
import { useQueueCounts } from '../lib/useQueueCounts'
import { useSession, useUser } from '../lib/session'
import {
  IconBooks, IconCalendar, IconChevronLeft, IconChevronRight, IconForms, IconInbox, IconLogout, IconMenu,
  IconSettings, IconSummary, IconTrackers, IconUser, IconUsers, IconX,
} from './Icons'

function readCollapsed() {
  try { return localStorage.getItem('sidebar-collapsed') === '1' } catch { return false }
}

function NavItem({ to, icon, label, collapsed, badge, end, onNavigate }: {
  to: string; icon: ReactNode; label: string; collapsed: boolean; badge?: number; end?: boolean; onNavigate?: () => void
}) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        `group relative flex min-h-12 items-center gap-4 rounded-lg px-3 font-display text-[17px] transition-colors duration-150 ${
          isActive ? 'bg-canvas font-semibold text-navy' : 'text-ink hover:bg-canvas/70'
        } ${collapsed ? 'justify-center px-0' : ''}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute top-2 bottom-2 left-0 w-1 rounded-full bg-navy" aria-hidden />}
          <span className={isActive ? 'text-navy' : 'text-ink'}>{icon}</span>
          <span className={collapsed ? 'sr-only' : ''}>{label}</span>
          {!!badge && (
            <span className={`num grid min-w-5 place-items-center rounded-full bg-ember px-1.5 text-[11px] font-bold text-white ${collapsed ? 'absolute top-1.5 right-2' : 'ml-auto'}`}>
              {badge}
              <span className="sr-only"> waiting</span>
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

function FormsSubnav({ onNavigate }: { onNavigate?: () => void }) {
  const user = useUser()
  const visible = new Set(visibleFormTypes(user))
  return (
    <div className="mt-1 mb-2 space-y-3 rounded-lg bg-canvas p-3">
      {FORM_GROUP_ORDER.map((g) => {
        const items = FORMS.filter((f) => f.group === g && visible.has(f.key))
        if (!items.length) return null
        return (
          <div key={g} className="rounded-md bg-white p-2.5 shadow-[0_1px_2px_rgb(19_33_55/0.06)]">
            <p className="px-1 pb-1.5 font-display text-[13px] font-bold text-ink">{GROUP_LABELS[g]}</p>
            <ul className="space-y-1">
              {items.map((f) => (
                <li key={f.key}>
                  <NavLink to={`/forms/${f.key}`} onClick={onNavigate}
                    className={({ isActive }) => `flex items-start gap-2 rounded px-2 py-1.5 text-[13px] leading-snug ${isActive ? 'bg-haze font-semibold text-navy' : 'bg-canvas/60 text-steel hover:bg-haze'}`}>
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-fog" aria-hidden />
                    {f.name}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

function Sidebar({ collapsed, onToggle, onNavigate, mobile }: { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void; mobile?: boolean }) {
  const user = useUser()
  const { signOut } = useSession()
  const loc = useLocation()
  const counts = useQueueCounts()
  const types = visibleFormTypes(user)
  const seesBooks = types.some((t) => FORMS.find((f) => f.key === t)?.group === 'bookkeeping')
  const inForms = loc.pathname.startsWith('/forms')
  const canSettings = user.is_admin || (user.committee === 'Finance' && user.role === 'head')

  return (
    <div className="flex h-full flex-col">
      <div className={`flex items-center gap-3 px-4 pt-6 pb-5 ${collapsed ? 'flex-col px-2' : ''}`}>
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 rounded-md" aria-label="Finance summary">
          <img src="/brand/logo.png" alt="" className={collapsed ? 'w-12' : 'w-14'} />
          {!collapsed && <span className="font-display text-[28px] font-bold text-navy">Finance</span>}
        </Link>
        {onToggle && (
          <button type="button" onClick={onToggle} className={`grid size-10 place-items-center rounded-md text-navy hover:bg-canvas ${collapsed ? '' : 'ml-auto'}`}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}>
            {collapsed ? <IconChevronRight size={22} /> : <IconChevronLeft size={26} />}
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="Main">
        <NavItem to="/" end icon={<IconSummary size={24} />} label="Summary" collapsed={collapsed} onNavigate={onNavigate} />
        {seesBooks && <NavItem to="/books" icon={<IconBooks size={26} />} label="Books" collapsed={collapsed} onNavigate={onNavigate} />}
        <NavItem to="/forms" icon={<IconForms size={26} />} label="Forms" collapsed={collapsed} onNavigate={onNavigate} />
        {inForms && !collapsed && <FormsSubnav onNavigate={onNavigate} />}
        <NavItem to="/trackers" icon={<IconTrackers size={26} />} label="Trackers" collapsed={collapsed} badge={counts.queue} onNavigate={onNavigate} />
        <NavItem to="/inputs" icon={<IconInbox size={26} />} label={canSeeAllSubmissions(user) ? 'Committee inputs' : 'Send to Finance'} collapsed={collapsed} badge={counts.inputs} onNavigate={onNavigate} />
        <NavItem to="/events" icon={<IconCalendar size={26} />} label="Events" collapsed={collapsed} onNavigate={onNavigate} />
        {(user.is_admin || canSettings) && <div className="mx-3 my-3 border-t border-mist" />}
        {user.is_admin && <NavItem to="/admin/users" icon={<IconUsers size={24} />} label="Accounts" collapsed={collapsed} onNavigate={onNavigate} />}
        {canSettings && <NavItem to="/admin/settings" icon={<IconSettings size={24} />} label="Settings" collapsed={collapsed} onNavigate={onNavigate} />}
      </nav>

      <div className={`border-t border-mist px-3 py-4 ${mobile ? 'pb-6' : ''}`}>
        <NavLink to="/profile" onClick={onNavigate} title={collapsed ? 'Your profile' : undefined}
          className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 ${isActive ? 'bg-canvas' : 'hover:bg-canvas/70'} ${collapsed ? 'justify-center px-0' : ''}`}>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-haze text-navy"><IconUser size={18} /></span>
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
              <span className="block truncate text-xs text-slate">{describeUser(user)}</span>
            </span>
          )}
        </NavLink>
        <button type="button" onClick={signOut}
          className={`mt-2 flex min-h-12 w-full items-center gap-4 rounded-lg px-3 font-display text-[20px] font-bold text-navy hover:bg-canvas ${collapsed ? 'justify-center px-0' : ''}`}>
          <IconLogout size={30} />
          <span className={collapsed ? 'sr-only' : ''}>Logout</span>
        </button>
      </div>
    </div>
  )
}

export function Layout() {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [drawer, setDrawer] = useState(false)
  const toggle = () => {
    setCollapsed((c) => {
      try { localStorage.setItem('sidebar-collapsed', c ? '0' : '1') } catch { /* storage unavailable */ }
      return !c
    })
  }

  return (
    <div className="min-h-screen lg:flex">
      <a href="#main" className="sr-only z-50 rounded bg-navy px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>

      {/* Desktop sidebar */}
      <aside className={`sticky top-0 hidden h-screen shrink-0 bg-white shadow-[2px_0_8px_rgb(19_33_55/0.08)] transition-[width] duration-200 lg:block ${collapsed ? 'w-[84px]' : 'w-[300px]'}`}>
        <Sidebar collapsed={collapsed} onToggle={toggle} />
      </aside>

      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 bg-white px-4 shadow-[0_1px_4px_rgb(19_33_55/0.08)] lg:hidden">
        <button type="button" onClick={() => setDrawer(true)} className="grid size-11 place-items-center rounded-md text-navy hover:bg-canvas" aria-label="Open menu">
          <IconMenu size={24} />
        </button>
        <Link to="/" className="flex items-center gap-2">
          <img src="/brand/logo.png" alt="" className="w-10" />
          <span className="font-display text-xl font-bold text-navy">Finance</span>
        </Link>
      </header>
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setDrawer(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-[86%] max-w-[320px] animate-toast-in bg-white shadow-[var(--shadow-pop)]" aria-label="Menu">
            <button type="button" onClick={() => setDrawer(false)} className="absolute top-5 right-3 z-10 grid size-10 place-items-center rounded-md text-navy hover:bg-canvas" aria-label="Close menu">
              <IconX />
            </button>
            <Sidebar collapsed={false} onNavigate={() => setDrawer(false)} mobile />
          </aside>
        </div>
      )}

      <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-[1180px]">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
