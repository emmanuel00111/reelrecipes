import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { House, CookingPot, ShoppingBasket, Plus, LogOut, User, ChefHat } from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Avatar } from './ui'

export function Logo({ className }) {
  return (
    <Link to="/" className={clsx('flex items-center gap-2', className)} aria-label="ReelRecipes home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white shadow-sm">
        <ChefHat size={20} strokeWidth={2.2} />
      </span>
      <span className="font-display text-xl font-semibold tracking-tight text-ink-900">ReelRecipes</span>
    </Link>
  )
}

const NAV = [
  { to: '/', label: 'Feed', icon: House, end: true },
  { to: '/kitchen', label: 'My kitchen', icon: CookingPot },
  { to: '/kitchen/shopping', label: 'Shopping list', icon: ShoppingBasket },
]

function UserMenu() {
  const { profile, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef()
  const navigate = useNavigate()
  const toast = useToast()
  useEffect(() => {
    const close = e => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(o => !o)} className="flex items-center rounded-full ring-2 ring-transparent transition hover:ring-brand-200" aria-label="Account menu" aria-expanded={open}>
        <Avatar profile={profile} size={36} />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-56 animate-fade-up overflow-hidden rounded-2xl border border-ink-200 bg-white p-1.5 shadow-lift">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold">{profile?.display_name}</p>
            <p className="truncate text-xs text-ink-500">@{profile?.username}</p>
          </div>
          <div className="my-1 h-px bg-ink-100" />
          <Link to={`/u/${profile?.username}`} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-ink-50"><User size={16} />Your profile</Link>
          <Link to="/kitchen" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-ink-50"><CookingPot size={16} />My kitchen</Link>
          <button
            onClick={async () => { setOpen(false); await signOut(); toast('Signed out. See you soon!'); navigate('/') }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-700 hover:bg-ink-50"
          ><LogOut size={16} />Sign out</button>
        </div>
      )}
    </div>
  )
}

export default function AppShell() {
  const { user, profile, loading } = useAuth()
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-ink-200/60 bg-cream/85 backdrop-blur-md">
        <div className="container-page flex h-16 items-center gap-3 sm:gap-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map(n => (
              <NavLink key={n.to} to={n.to} end={n.end ?? true}
                className={({ isActive }) => clsx('whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition',
                  isActive ? 'bg-ink-900 text-white' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900')}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/new" className="btn-primary btn-sm hidden whitespace-nowrap sm:inline-flex" aria-label="New recipe"><Plus size={16} /><span className="sm:max-md:inline md:max-lg:hidden">New recipe</span></Link>
            {loading ? <div className="skeleton h-9 w-9 rounded-full" />
              : user && profile ? <UserMenu />
                : (
                  <>
                    <Link to="/login" className="btn-ghost btn-sm hidden whitespace-nowrap sm:inline-flex">Log in</Link>
                    <Link to="/signup" className="btn-dark btn-sm whitespace-nowrap">Sign up</Link>
                  </>
                )}
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-12">
        <Outlet />
      </main>

      <footer className="hidden border-t border-ink-200/60 py-8 md:block">
        <div className="container-page flex items-center justify-between text-sm text-ink-500">
          <span>© {new Date().getFullYear()} ReelRecipes · Learn to cook from the videos you love.</span>
          <span>Food photography via video creators &amp; TheMealDB</span>
        </div>
      </footer>

      {/* Mobile tab bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-white/95 backdrop-blur md:hidden">
        <div className="grid grid-cols-4">
          {[NAV[0], NAV[1], { to: '/new', label: 'New', icon: Plus }, user && profile
            ? { to: `/u/${profile.username}`, label: 'Profile', icon: User }
            : { to: '/login', label: 'Log in', icon: User }].map(n => (
            <NavLink key={n.label} to={n.to} end
              className={({ isActive }) => clsx('flex flex-col items-center gap-0.5 pt-2.5 text-[11px] font-medium', isActive ? 'text-brand-600' : 'text-ink-500')}>
              <n.icon size={22} />{n.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
