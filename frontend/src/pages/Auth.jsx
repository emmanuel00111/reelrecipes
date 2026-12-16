import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, MailCheck } from 'lucide-react'
import clsx from 'clsx'
import { Logo } from '../components/AppShell'
import { Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useGuestRecipes } from '../hooks/useGuestRecipes'
import { usernameTaken } from '../lib/data'

function safeNext(next) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/'
}

function friendly(error) {
  const m = error?.message ?? String(error)
  if (/invalid login/i.test(m)) return 'That email and password don’t match. Check for typos and try again.'
  if (/email not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox for the link.'
  if (/already registered/i.test(m)) return 'An account with this email already exists. Try logging in instead.'
  if (/rate limit/i.test(m)) return 'Too many attempts. Please wait a minute and try again.'
  if (/email address .* is invalid/i.test(m)) return 'We can’t send mail to that address. Check it’s spelled right, or try another email.'
  return m
}

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-3xl font-semibold">{title}</h1>
          <p className="mt-2 text-ink-600">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-center text-sm text-ink-600">{footer}</p>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-ink-900 lg:block">
        <img src="https://www.themealdb.com/images/media/meals/g373701551450225.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/30 to-transparent" />
        <div className="absolute inset-x-12 bottom-12 text-white">
          <p className="font-display text-3xl font-medium leading-snug">From the reel you saved to dinner on the table, one calm step at a time.</p>
          <p className="mt-4 text-sm text-ink-300">Step-by-step recipes · Cook mode with timers · A community of beginner cooks</p>
        </div>
      </div>
    </div>
  )
}

function PasswordInput({ value, onChange, id, autoComplete }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} required minLength={8} autoComplete={autoComplete}
        value={value} onChange={onChange} className="input pr-11" />
      <button type="button" onClick={() => setShow(s => !s)} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-400 hover:text-ink-700"
        aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  )
}

export function Login() {
  const { signIn, user } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const next = safeNext(params.get('next'))

  useEffect(() => { if (user) navigate(next, { replace: true }) }, [user, next, navigate])

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError(null)
    try { await signIn(email.trim(), password); toast('Welcome back!') } catch (err) { setError(friendly(err)) } finally { setBusy(false) }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to your kitchen."
      footer={<>New here? <Link to={`/signup${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-brand-600 hover:underline">Create a free account</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <PasswordInput id="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800">{error}</p>}
        <button disabled={busy} className="btn-primary btn-lg w-full">{busy && <Spinner size={16} />}Log in</button>
      </form>
    </AuthLayout>
  )
}

const LEVELS = [['beginner', 'Total beginner'], ['home cook', 'I cook sometimes'], ['confident', 'Pretty confident']]

export function Signup() {
  const { signUp, user } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const guest = useGuestRecipes()
  const next = safeNext(params.get('next'))
  const [form, setForm] = useState({ displayName: '', username: '', email: '', password: '', cookingLevel: 'beginner' })
  const [usernameState, setUsernameState] = useState(null) // null | 'checking' | 'ok' | 'taken' | 'invalid'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [sentTo, setSentTo] = useState(null)

  useEffect(() => { if (user) navigate(next, { replace: true }) }, [user, next, navigate])

  // Suggest a username from the display name until the user edits it.
  const [touchedUsername, setTouchedUsername] = useState(false)
  useEffect(() => {
    if (touchedUsername) return
    setForm(f => ({ ...f, username: f.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) }))
  }, [form.displayName, touchedUsername])

  useEffect(() => {
    const u = form.username
    if (!u) { setUsernameState(null); return }
    if (!/^[a-z0-9_]{3,24}$/.test(u)) { setUsernameState('invalid'); return }
    setUsernameState('checking')
    const t = setTimeout(() => usernameTaken(u).then(taken => setUsernameState(taken ? 'taken' : 'ok')).catch(() => setUsernameState(null)), 350)
    return () => clearTimeout(t)
  }, [form.username])

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    if (usernameState === 'taken' || usernameState === 'invalid') return
    setBusy(true); setError(null)
    try {
      const { needsConfirmation } = await signUp({ ...form, email: form.email.trim(), displayName: form.displayName.trim() })
      if (needsConfirmation) setSentTo(form.email.trim())
      else toast(guest.recipes.length ? `Welcome! Your ${guest.recipes.length} recipe${guest.recipes.length === 1 ? ' is' : 's are'} now in your kitchen.` : 'Welcome to ReelRecipes!')
    } catch (err) { setError(friendly(err)) } finally { setBusy(false) }
  }

  if (sentTo) {
    return (
      <AuthLayout title="Check your inbox" subtitle="One last step."
        footer={<>Already confirmed? <Link to="/login" className="font-semibold text-brand-600 hover:underline">Log in</Link></>}>
        <div className="rounded-2xl bg-herb-50 p-5 text-herb-900 ring-1 ring-herb-200">
          <MailCheck className="mb-3 text-herb-600" />
          <p className="text-sm leading-relaxed">We sent a confirmation link to <strong>{sentTo}</strong>. Click it to activate your account{guest.recipes.length ? ' and your recipes will be waiting in your kitchen' : ''}.</p>
        </div>
      </AuthLayout>
    )
  }

  const hint = {
    checking: <span className="text-ink-400">Checking…</span>,
    ok: <span className="text-herb-600">@{form.username} is available</span>,
    taken: <span className="text-brand-600">That username is taken</span>,
    invalid: <span className="text-brand-600">3–24 characters: lowercase letters, numbers, underscores</span>,
  }[usernameState]

  return (
    <AuthLayout title="Create your free account" subtitle={guest.recipes.length ? `Keep the ${guest.recipes.length} recipe${guest.recipes.length === 1 ? '' : 's'} you've made and get unlimited extractions.` : 'Unlimited recipes, cook mode, and a community of beginner cooks.'}
      footer={<>Already have an account? <Link to={`/login${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-brand-600 hover:underline">Log in</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="dn" className="label">Your name</label>
          <input id="dn" required maxLength={60} autoComplete="name" value={form.displayName} onChange={set('displayName')} className="input" />
        </div>
        <div>
          <label htmlFor="un" className="label">Username</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400">@</span>
            <input id="un" required autoComplete="username" value={form.username}
              onChange={e => { setTouchedUsername(true); setForm(f => ({ ...f, username: e.target.value.toLowerCase() })) }}
              className={clsx('input pl-8', (usernameState === 'taken' || usernameState === 'invalid') && 'border-brand-300')} />
          </div>
          {hint && <p className="mt-1 text-xs">{hint}</p>}
        </div>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" required autoComplete="email" value={form.email} onChange={set('email')} className="input" />
        </div>
        <div>
          <label htmlFor="pw" className="label">Password</label>
          <PasswordInput id="pw" autoComplete="new-password" value={form.password} onChange={set('password')} />
          <p className="mt-1 text-xs text-ink-400">At least 8 characters.</p>
        </div>
        <fieldset>
          <legend className="label">How comfortable are you in the kitchen?</legend>
          <div className="flex flex-wrap gap-2">
            {LEVELS.map(([v, l]) => (
              <label key={v} className={clsx('cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                form.cookingLevel === v ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 text-ink-600 hover:border-ink-300')}>
                <input type="radio" name="level" className="sr-only" value={v} checked={form.cookingLevel === v} onChange={set('cookingLevel')} />{l}
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800">{error}</p>}
        <button disabled={busy || usernameState === 'taken' || usernameState === 'invalid'} className="btn-primary btn-lg w-full">{busy && <Spinner size={16} />}Create account</button>
      </form>
    </AuthLayout>
  )
}
