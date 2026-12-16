import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleAlert, Loader2, X, UtensilsCrossed } from 'lucide-react'
import clsx from 'clsx'
import { DIFFICULTY } from '../../lib/format'

// ── Avatar: photo if set, otherwise warm initials ──────────────
const TINTS = ['bg-brand-100 text-brand-800', 'bg-herb-100 text-herb-800', 'bg-amber-100 text-amber-800', 'bg-sky-100 text-sky-800', 'bg-rose-100 text-rose-800', 'bg-violet-100 text-violet-800']

export function Avatar({ profile, size = 40, className, link = false }) {
  const name = profile?.display_name || profile?.username || '?'
  const initials = name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const tint = TINTS[[...(profile?.username ?? name)].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length]
  const el = profile?.avatar_url
    ? <img src={profile.avatar_url} alt="" className={clsx('shrink-0 rounded-full object-cover', className)} style={{ width: size, height: size }} />
    : (
      <span
        className={clsx('inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold', tint, className)}
        style={{ width: size, height: size, fontSize: size * 0.38 }}
        aria-hidden
      >{initials}</span>
    )
  return link && profile?.username ? <Link to={`/u/${profile.username}`} className="shrink-0">{el}</Link> : el
}

// ── RecipeImage: real photo → fallback photo → tasteful tile ───
export function RecipeImage({ recipe, className, sizes, eager = false }) {
  const sources = [...new Set([recipe?.image_url, recipe?.image_fallback, recipe?.thumbnail].filter(Boolean))]
  // Track failures/loads by URL rather than resetting in an effect: cached
  // images can fire `load` before effects run.
  const [failed, setFailed] = useState(() => new Set())
  const [loadedSrc, setLoadedSrc] = useState(null)
  const src = sources.find(s => !failed.has(s))
  const loaded = loadedSrc === src
  const markLoaded = el => { if (el?.complete && el.naturalWidth && loadedSrc !== el.getAttribute('src')) setLoadedSrc(el.getAttribute('src')) }

  return (
    <div className={clsx('relative overflow-hidden bg-ink-100', className)}>
      {src ? (
        <>
          {!loaded && <div className="skeleton absolute inset-0 rounded-none" />}
          <img
            key={src}
            ref={markLoaded}
            src={src}
            alt={recipe?.title ?? ''}
            sizes={sizes}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            onLoad={() => setLoadedSrc(src)}
            onError={() => setFailed(f => new Set(f).add(src))}
            className={clsx('h-full w-full object-cover transition duration-500', loaded ? 'opacity-100' : 'opacity-0')}
          />
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-brand-100 via-amber-50 to-herb-100 text-brand-700/70">
          <UtensilsCrossed size={28} strokeWidth={1.5} />
          <span className="px-4 text-center font-display text-sm font-semibold text-ink-700/80 line-clamp-2">{recipe?.title}</span>
        </div>
      )}
    </div>
  )
}

export function DifficultyBadge({ level, className }) {
  const d = DIFFICULTY[level]
  if (!d) return null
  return (
    <span className={clsx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset', d.className, className)}>
      <span className="flex gap-0.5" aria-hidden>
        {[0, 1, 2].map(i => (
          <span key={i} className={clsx('h-1.5 w-1.5 rounded-full', i <= ['easy', 'medium', 'hard'].indexOf(level) ? 'bg-current' : 'bg-current opacity-25')} />
        ))}
      </span>
      {d.label}
    </span>
  )
}

export function Spinner({ size = 18, className }) {
  return <Loader2 size={size} className={clsx('animate-spin', className)} aria-label="Loading" />
}

export function PageLoader() {
  return <div className="flex min-h-[50vh] items-center justify-center text-ink-400"><Spinner size={28} /></div>
}

export function EmptyState({ icon: Icon = UtensilsCrossed, title, children, action, className }) {
  return (
    <div className={clsx('flex flex-col items-center rounded-3xl border border-dashed border-ink-200 bg-white/60 px-6 py-14 text-center', className)}>
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-500"><Icon size={26} /></span>
      <h3 className="text-xl font-semibold text-ink-900">{title}</h3>
      {children && <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-500">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry, className }) {
  return (
    <div className={clsx('flex flex-col items-center rounded-3xl border border-brand-200 bg-brand-50/60 px-6 py-10 text-center', className)}>
      <CircleAlert className="mb-3 text-brand-500" />
      <p className="font-semibold text-ink-900">Something went wrong</p>
      <p className="mt-1 max-w-sm text-sm text-ink-600">{error?.message ?? String(error)}</p>
      {onRetry && <button onClick={onRetry} className="btn-secondary btn-sm mt-4">Try again</button>}
    </div>
  )
}

export function RecipeCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="skeleton aspect-[4/3] rounded-none" />
      <div className="space-y-3 p-4">
        <div className="skeleton h-4 w-3/4" />
        <div className="skeleton h-3 w-1/2" />
        <div className="flex gap-2 pt-2"><div className="skeleton h-6 w-6 rounded-full" /><div className="skeleton h-3 w-24 self-center" /></div>
      </div>
    </div>
  )
}

export function Modal({ open, onClose, title, children, size = 'md' }) {
  useEffect(() => {
    if (!open) return
    const onKey = e => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink-900/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className={clsx('relative max-h-[92vh] w-full animate-fade-up overflow-y-auto rounded-t-3xl bg-white shadow-lift sm:rounded-3xl', size === 'sm' ? 'sm:max-w-sm' : 'sm:max-w-lg')}>
        <div className="flex items-center justify-between px-6 pt-5">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button onClick={onClose} className="btn-icon -mr-2 text-ink-500" aria-label="Close"><X size={20} /></button>
        </div>
        <div className="px-6 pb-6 pt-3">{children}</div>
      </div>
    </div>
  )
}

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={clsx('inline-flex rounded-full bg-ink-100 p-1', className)} role="tablist">
      {tabs.map(t => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={clsx('flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition',
            value === t.value ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800')}
        >
          {t.icon && <t.icon size={15} />}{t.label}
          {t.count != null && <span className="text-xs font-medium text-ink-400">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}
