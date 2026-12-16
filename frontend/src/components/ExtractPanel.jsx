import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Link2, Upload, Sparkles, X, FileVideo } from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../context/AuthContext'
import { useRequireAuth } from '../context/AuthPromptContext'
import { useToast } from '../context/ToastContext'
import { useGuestRecipes } from '../hooks/useGuestRecipes'
import { extractFromFile, extractFromUrl, getGuestUsage } from '../lib/api'
import { Spinner } from './ui'

const STAGES = ['Watching the video…', 'Writing down ingredients…', 'Breaking it into simple steps…', 'Finding a photo of the dish…']

export default function ExtractPanel({ variant = 'hero', autoFocus = false }) {
  const { user, loading: authLoading } = useAuth()
  const requireAuth = useRequireAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const guest = useGuestRecipes()
  const fileRef = useRef()

  const [mode, setMode] = useState('link')
  const [url, setUrl] = useState('')
  const [file, setFile] = useState(null)
  const [hint, setHint] = useState('')
  const [showHint, setShowHint] = useState(false)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState(0)
  const [error, setError] = useState(null)
  const [usage, setUsage] = useState(null)

  useEffect(() => {
    if (authLoading || user) { setUsage(null); return }
    getGuestUsage().then(setUsage).catch(() => {})
  }, [user, authLoading])

  useEffect(() => {
    if (!busy) return
    setStage(0)
    const t = setInterval(() => setStage(s => Math.min(s + 1, STAGES.length - 1)), 2800)
    return () => clearInterval(t)
  }, [busy])

  const outOfFree = !user && usage?.remaining === 0

  async function submit(e) {
    e.preventDefault()
    setError(null)
    if (outOfFree) { requireAuth('limit'); return }
    if (mode === 'link' && !/^https?:\/\//i.test(url.trim())) { setError('Paste a full link, starting with https://'); return }
    if (mode === 'file' && !file) { setError('Choose a video file first.'); return }

    setBusy(true)
    try {
      const res = mode === 'link' ? await extractFromUrl(url.trim(), hint) : await extractFromFile(file, hint)
      if (res.usage) setUsage({ guest: true, ...res.usage })
      if (!user) guest.add(res.recipe)
      toast(`“${res.recipe.title}” is ready`)
      navigate(`/recipes/${res.recipe.id}`)
    } catch (err) {
      if (err.code === 'GUEST_LIMIT') { setUsage({ guest: true, ...err.usage }); requireAuth('limit') }
      else {
        if (err.code === 'NEEDS_CAPTION') setShowHint(true)
        setError(err.message)
      }
    } finally {
      setBusy(false)
    }
  }

  const hero = variant === 'hero'

  return (
    <form onSubmit={submit} className={clsx('relative', hero ? 'rounded-3xl bg-white p-2 shadow-lift ring-1 ring-ink-200/60' : 'card p-5')}>
      {busy && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-3xl bg-white/95 text-center backdrop-blur-sm">
          <Spinner size={28} className="text-brand-500" />
          <p className="font-display text-lg font-semibold text-ink-900">{STAGES[stage]}</p>
          <p className="text-sm text-ink-500">This usually takes 10–20 seconds</p>
        </div>
      )}

      <div className={clsx('flex gap-1', hero ? 'px-2 pt-1' : 'mb-3')}>
        {[['link', 'Paste a link', Link2], ['file', 'Upload a video', Upload]].map(([m, label, Icon]) => (
          <button key={m} type="button" onClick={() => setMode(m)}
            className={clsx('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition',
              mode === m ? 'bg-brand-50 text-brand-700' : 'text-ink-500 hover:text-ink-800')}>
            <Icon size={14} />{label}
          </button>
        ))}
      </div>

      <div className={clsx('flex flex-col gap-2 sm:flex-row', hero && 'p-1')}>
        {mode === 'link' ? (
          <input
            value={url}
            onChange={e => setUrl(e.target.value)}
            autoFocus={autoFocus}
            inputMode="url"
            placeholder="https://www.youtube.com/watch?v=…  or a TikTok / Reels link"
            className={clsx('input flex-1', hero && 'border-transparent bg-ink-50 py-3.5 text-base focus:bg-white')}
            aria-label="Video link"
          />
        ) : (
          <button type="button" onClick={() => fileRef.current.click()}
            className={clsx('input flex flex-1 items-center gap-2 text-left', hero && 'border-transparent bg-ink-50 py-3.5', !file && 'text-ink-400')}>
            <FileVideo size={18} className="shrink-0" />
            <span className="truncate">{file ? file.name : 'Choose a video or audio file (max 25 MB)'}</span>
            {file && <X size={16} className="ml-auto shrink-0 text-ink-400" onClick={e => { e.stopPropagation(); setFile(null) }} />}
          </button>
        )}
        <input ref={fileRef} type="file" accept="video/*,audio/*" className="hidden" onChange={e => setFile(e.target.files[0] ?? null)} />
        <button type="submit" disabled={busy} className={clsx('btn-primary', hero && 'btn-lg')}>
          <Sparkles size={18} />Get the recipe
        </button>
      </div>

      <div className={clsx('flex flex-wrap items-center justify-between gap-2 text-xs', hero ? 'px-3 pb-2 pt-1' : 'mt-3')}>
        <button type="button" onClick={() => setShowHint(s => !s)} className="font-medium text-ink-500 underline-offset-2 hover:text-ink-800 hover:underline">
          {showHint ? 'Hide caption' : '+ Add the caption or description (more accurate)'}
        </button>
        {!user && usage && (
          <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold', outOfFree ? 'bg-brand-50 text-brand-700' : 'bg-herb-50 text-herb-700')}>
            <span className="flex gap-0.5">
              {Array.from({ length: usage.limit }).map((_, i) => (
                <span key={i} className={clsx('h-1.5 w-3 rounded-full', i < usage.remaining ? 'bg-current' : 'bg-current opacity-20')} />
              ))}
            </span>
            {outOfFree ? 'No free recipes left' : `${usage.remaining} of ${usage.limit} free recipes left`}
          </span>
        )}
      </div>

      {showHint && (
        <div className={clsx(hero ? 'px-2 pb-2' : 'mt-2')}>
          <textarea value={hint} onChange={e => setHint(e.target.value)} rows={3}
            placeholder="Paste the video caption, description or pinned comment. It helps a lot for TikTok and Reels."
            className="input resize-y text-sm" />
        </div>
      )}

      {error && (
        <p role="alert" className={clsx('flex items-start gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800', hero ? 'mx-2 mb-2' : 'mt-3')}>
          {error}
        </p>
      )}
    </form>
  )
}
