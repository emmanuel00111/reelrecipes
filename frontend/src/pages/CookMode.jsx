import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, ListChecks, PartyPopper, X } from 'lucide-react'
import clsx from 'clsx'
import { ErrorState, PageLoader } from '../components/ui'
import StepTimer from '../components/StepTimer'
import { useAsync } from '../hooks/useAsync'
import { getGuestRecipe } from '../hooks/useGuestRecipes'
import { fetchRecipe } from '../lib/data'
import { ingredientLabel } from '../lib/format'

/** Hands-free, big-text, one-step-at-a-time cooking view. */
export default function CookMode() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isLocal = id.startsWith('local-')
  const { data: recipe, error, loading, reload } = useAsync(() => (isLocal ? getGuestRecipe(id) : fetchRecipe(id)), [id])
  const [step, setStep] = useState(-1) // -1 = "gather ingredients"
  const [showIngredients, setShowIngredients] = useState(false)

  const steps = recipe?.steps ?? []
  const total = steps.length
  const finished = step >= total

  const go = useCallback(d => setStep(s => Math.max(-1, Math.min(total, s + d))), [total])

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(1) }
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'Escape') navigate(`/recipes/${id}`)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, id, navigate])

  // Keep the screen awake while cooking, where supported.
  useEffect(() => {
    let lock
    navigator.wakeLock?.request('screen').then(l => { lock = l }).catch(() => {})
    return () => { lock?.release?.() }
  }, [])

  if (loading) return <PageLoader />
  if (error || !recipe) return <div className="container-page py-16"><ErrorState error={error ?? 'Recipe not found'} onRetry={reload} /></div>

  const current = steps[step]
  const progress = total ? Math.max(0, Math.min(1, (step + 1) / total)) : 0
  const mentioned = current ? recipe.ingredients.filter(i => i.name && current.text.toLowerCase().includes(i.name.split(',')[0].split(' ').pop())) : []

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ink-900 text-white">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
        <Link to={`/recipes/${id}`} className="btn-icon text-ink-300 hover:bg-white/10 hover:text-white" aria-label="Exit cook mode"><X size={22} /></Link>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold">{recipe.title}</p>
          <p className="text-xs text-ink-400">{step < 0 ? 'Get ready' : finished ? 'All done' : `Step ${step + 1} of ${total}`}</p>
        </div>
        <button onClick={() => setShowIngredients(s => !s)} className={clsx('btn-sm btn', showIngredients ? 'bg-white text-ink-900' : 'bg-white/10 text-white hover:bg-white/20')}>
          <ListChecks size={16} />Ingredients
        </button>
      </div>
      <div className="h-1 bg-white/10"><div className="h-full bg-brand-500 transition-all duration-300" style={{ width: `${progress * 100}%` }} /></div>

      <div className="relative flex flex-1 overflow-hidden">
        {/* Main step */}
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-10 text-center">
          {step < 0 ? (
            <div className="max-w-2xl animate-fade-up">
              <p className="eyebrow text-brand-300">Before you start</p>
              <h2 className="mt-3 text-4xl font-semibold sm:text-5xl">Gather your ingredients</h2>
              <p className="mx-auto mt-4 max-w-md text-lg text-ink-300">Get everything out and measured first. Cooks call this <em>mise en place</em>, and it makes everything calmer.</p>
              <ul className="mx-auto mt-8 grid max-w-xl gap-2 text-left sm:grid-cols-2">
                {recipe.ingredients.map((ing, i) => {
                  const l = ingredientLabel(ing)
                  return <li key={i} className="rounded-xl bg-white/5 px-4 py-2.5 text-[15px]"><span className="font-semibold text-white">{l.qty}</span> <span className="text-ink-300">{l.name}</span></li>
                })}
              </ul>
            </div>
          ) : finished ? (
            <div className="max-w-xl animate-fade-up">
              <PartyPopper size={56} className="mx-auto text-brand-400" />
              <h2 className="mt-5 text-4xl font-semibold sm:text-5xl">You cooked it!</h2>
              <p className="mt-4 text-lg text-ink-300">Plate it up and snap a photo. Sharing your cook helps other beginners know they can do it too.</p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link to={`/recipes/${id}#cooked`} className="btn-primary btn-lg">Share my cook</Link>
                <button onClick={() => setStep(-1)} className="btn btn-lg bg-white/10 text-white hover:bg-white/20">Start over</button>
              </div>
            </div>
          ) : (
            <div key={step} className="max-w-3xl animate-fade-up">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 font-display text-2xl font-semibold">{step + 1}</span>
              <p className="mt-8 text-balance font-display text-3xl font-medium leading-snug sm:text-4xl lg:text-[2.75rem] lg:leading-[1.25]">{current.text}</p>
              {current.time > 0 && <div className="mt-8 [&_button]:bg-white [&_button]:text-ink-900"><StepTimer key={step} minutes={current.time} size="lg" /></div>}
              {mentioned.length > 0 && (
                <div className="mt-8 flex flex-wrap justify-center gap-2">
                  {mentioned.slice(0, 6).map((ing, i) => {
                    const l = ingredientLabel(ing)
                    return <span key={i} className="rounded-full bg-white/10 px-3 py-1 text-sm text-ink-200">{l.qty} {l.name}</span>
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Ingredient drawer */}
        {showIngredients && (
          <aside className="absolute inset-y-0 right-0 w-full max-w-sm animate-fade-up overflow-y-auto border-l border-white/10 bg-ink-800 p-5 sm:relative">
            <p className="mb-3 font-display text-lg font-semibold">Ingredients</p>
            <ul className="space-y-2">
              {recipe.ingredients.map((ing, i) => {
                const l = ingredientLabel(ing)
                return <li key={i} className="flex gap-2 text-sm"><Check size={16} className="mt-0.5 shrink-0 text-herb-400" /><span><span className="font-semibold">{l.qty}</span> {l.name}</span></li>
              })}
            </ul>
          </aside>
        )}
      </div>

      {/* Controls */}
      <div className="pb-safe flex items-center gap-3 border-t border-white/10 px-4 pt-3 sm:px-6">
        <button onClick={() => go(-1)} disabled={step < 0} className="btn btn-lg bg-white/10 text-white hover:bg-white/20">
          <ArrowLeft size={20} /><span className="hidden sm:inline">Back</span>
        </button>
        <div className="scrollbar-hide flex flex-1 justify-center gap-1.5 overflow-x-auto">
          {steps.map((_, i) => (
            <button key={i} onClick={() => setStep(i)} aria-label={`Go to step ${i + 1}`}
              className={clsx('h-2 rounded-full transition-all', i === step ? 'w-8 bg-brand-500' : i < step ? 'w-2 bg-white/60' : 'w-2 bg-white/20')} />
          ))}
        </div>
        {!finished && (
          <button onClick={() => go(1)} className="btn-primary btn-lg">
            {step < 0 ? "I'm ready" : step === total - 1 ? 'Finish' : 'Next'}<ArrowRight size={20} />
          </button>
        )}
      </div>
      <p className="hidden pb-3 text-center text-[11px] text-ink-500 sm:block">Tip: use ← → or the space bar. Your screen stays awake while cooking.</p>
    </div>
  )
}
