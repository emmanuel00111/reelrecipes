import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, Bookmark, Camera, ExternalLink, Globe, Heart, Lightbulb, Lock, Play, Share2, Trash2, Users, UtensilsCrossed,
} from 'lucide-react'
import clsx from 'clsx'
import { Avatar, DifficultyBadge, EmptyState, ErrorState, PageLoader, RecipeImage } from '../components/ui'
import PlatformBadge from '../components/PlatformBadge'
import IngredientChecklist from '../components/IngredientChecklist'
import StepTimer from '../components/StepTimer'
import Comments from '../components/Comments'
import FollowButton from '../components/FollowButton'
import { CookedThisModal, CookPostCard } from '../components/CookPosts'
import { useAuth } from '../context/AuthContext'
import { useRequireAuth } from '../context/AuthPromptContext'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../hooks/useAsync'
import { useReactions } from '../hooks/useReactions'
import { getGuestRecipe, useGuestRecipes } from '../hooks/useGuestRecipes'
import { deleteCook, deleteRecipe, fetchRecentCooks, fetchRecipe, setRecipePublic } from '../lib/data'
import { count, DIFFICULTY, formatMinutes } from '../lib/format'

function Stat({ label, value }) {
  if (!value) return null
  return (
    <div className="rounded-2xl bg-white px-4 py-3 ring-1 ring-ink-200/70">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">{label}</p>
      <p className="mt-0.5 font-display text-lg font-semibold text-ink-900">{value}</p>
    </div>
  )
}

export default function RecipePage() {
  const { id } = useParams()
  const isLocal = id.startsWith('local-')
  const { user } = useAuth()
  const requireAuth = useRequireAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const guest = useGuestRecipes()
  const [cookOpen, setCookOpen] = useState(false)

  const { data: recipe, error, loading, reload, setData } = useAsync(
    () => (isLocal ? getGuestRecipe(id) : fetchRecipe(id)), [id, isLocal, user?.id])
  const cooks = useAsync(() => (isLocal ? [] : fetchRecentCooks({ recipeId: id, limit: 24 })), [id, isLocal])
  const reactions = useReactions(recipe && !isLocal ? [recipe.id] : [])

  // Coming from cook mode's "Share my cook": jump to the section and open the form.
  useEffect(() => {
    if (!recipe || window.location.hash !== '#cooked') return
    document.getElementById('cooked')?.scrollIntoView({ behavior: 'smooth' })
    if (requireAuth('cook')) setCookOpen(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe?.id])

  if (loading) return <PageLoader />
  if (error) return <div className="container-page py-16"><ErrorState error={error} onRetry={reload} /></div>
  if (!recipe) {
    return (
      <div className="container-page py-16">
        <EmptyState icon={UtensilsCrossed} title="Recipe not found" action={<Link to="/" className="btn-dark">Back to the feed</Link>}>
          It may have been deleted, or it's private to the cook who made it.
        </EmptyState>
      </div>
    )
  }

  const isOwner = user && recipe.user_id === user.id
  const liked = reactions.isLiked(recipe.id)
  const saved = reactions.isSaved(recipe.id)
  const likes = count(recipe.likes) + reactions.likeDelta(recipe.id)
  const steps = recipe.steps ?? []

  async function togglePublic() {
    try {
      const r = await setRecipePublic(recipe.id, !recipe.is_public)
      setData(d => ({ ...d, is_public: r.is_public }))
      toast(r.is_public ? 'Shared to the community feed' : 'Recipe is now private')
    } catch (e) { toast(e.message, { tone: 'error' }) }
  }

  async function remove() {
    if (!window.confirm(`Delete “${recipe.title}”? This can't be undone.`)) return
    try {
      if (isLocal) guest.remove(recipe.id)
      else await deleteRecipe(recipe.id)
      toast('Recipe deleted')
      navigate(isLocal ? '/' : '/kitchen')
    } catch (e) { toast(e.message, { tone: 'error' }) }
  }

  async function share() {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: recipe.title, url })
      else { await navigator.clipboard.writeText(url); toast('Link copied') }
    } catch { /* cancelled */ }
  }

  async function removeCook(cook) {
    if (!window.confirm('Delete this post?')) return
    try { await deleteCook(cook); cooks.setData(cs => cs.filter(c => c.id !== cook.id)); toast('Post deleted') }
    catch (e) { toast(e.message, { tone: 'error' }) }
  }

  return (
    <article>
      {/* ── Header ── */}
      <div className="container-page pt-6">
        <button onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))} className="btn-ghost btn-sm -ml-3 mb-4">
          <ArrowLeft size={16} />Back
        </button>

        {isLocal && (
          <div className="mb-6 flex flex-col gap-3 rounded-2xl bg-ink-900 px-5 py-4 text-white sm:flex-row sm:items-center">
            <Lock size={18} className="shrink-0 text-brand-300" />
            <p className="flex-1 text-sm">This recipe is only saved on this device. Create a free account to keep it, share it and post your cook.</p>
            <Link to={`/signup?next=/kitchen`} className="btn bg-white text-ink-900 hover:bg-ink-100 btn-sm">Create account</Link>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
          <div className="relative">
            <RecipeImage recipe={recipe} eager className="aspect-[4/3] rounded-3xl shadow-card" />
            <PlatformBadge platform={recipe.platform} className="absolute left-4 top-4" />
            {recipe.image_credit && <span className="absolute bottom-3 right-3 rounded-full bg-ink-900/60 px-2.5 py-1 text-[11px] text-white backdrop-blur">{recipe.image_credit}</span>}
          </div>

          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <DifficultyBadge level={recipe.difficulty} />
              {recipe.difficulty && <span className="text-xs text-ink-500">{DIFFICULTY[recipe.difficulty]?.hint}</span>}
              {recipe.cuisine && <span className="chip">{recipe.cuisine}</span>}
            </div>
            <h1 className="mt-3 text-balance text-4xl font-semibold leading-tight sm:text-5xl">{recipe.title}</h1>
            {recipe.description && <p className="mt-3 text-lg leading-relaxed text-ink-600">{recipe.description}</p>}

            {recipe.author && (
              <div className="mt-5 flex items-center gap-3">
                <Avatar profile={recipe.author} size={44} link />
                <div className="min-w-0 flex-1">
                  <Link to={`/u/${recipe.author.username}`} className="font-semibold hover:underline">{recipe.author.display_name}</Link>
                  <p className="text-xs text-ink-500">@{recipe.author.username} · {recipe.author.cooking_level}</p>
                </div>
                <FollowButton profileId={recipe.author.id} size="sm" />
              </div>
            )}

            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Prep" value={formatMinutes(recipe.prep_time)} />
              <Stat label="Cook" value={formatMinutes(recipe.cook_time)} />
              <Stat label="Total" value={formatMinutes(recipe.total_time)} />
              <Stat label="Serves" value={recipe.servings} />
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              <Link to={`/recipes/${recipe.id}/cook`} className="btn-primary btn-lg flex-1 sm:flex-none"><Play size={18} fill="currentColor" />Start cook mode</Link>
              {!isLocal && (
                <>
                  <button onClick={() => reactions.toggleLike(recipe.id)} aria-pressed={liked}
                    className={clsx('btn-secondary btn-lg', liked && 'border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-50')}>
                    <Heart size={18} fill={liked ? 'currentColor' : 'none'} className={liked ? 'animate-pop' : ''} />{likes}
                  </button>
                  <button onClick={() => reactions.toggleSave(recipe.id)} aria-pressed={saved}
                    className={clsx('btn-secondary btn-lg', saved && 'border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-50')}>
                    <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />{saved ? 'Saved' : 'Save'}
                  </button>
                  <button onClick={share} className="btn-secondary btn-lg" aria-label="Share"><Share2 size={18} /></button>
                </>
              )}
            </div>

            {(isOwner || isLocal) && (
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-ink-50 p-3 text-sm">
                {isOwner && (
                  <button onClick={togglePublic} className={clsx('btn-sm', recipe.is_public ? 'btn-secondary' : 'btn-dark')}>
                    {recipe.is_public ? <><Lock size={14} />Make private</> : <><Globe size={14} />Share to community</>}
                  </button>
                )}
                <span className="flex-1 text-xs text-ink-500">
                  {isOwner && (recipe.is_public ? 'Visible to everyone in the feed.' : 'Only you can see this recipe.')}
                </span>
                <button onClick={remove} className="btn-ghost btn-sm text-brand-700"><Trash2 size={14} />Delete</button>
              </div>
            )}

            {recipe.tags?.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-1.5">
                {recipe.tags.map(t => <span key={t} className="chip bg-white ring-1 ring-ink-200">#{t}</span>)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="container-page mt-12 grid gap-10 lg:grid-cols-[380px_1fr] lg:gap-14">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <IngredientChecklist recipe={recipe} />
        </div>

        <div>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold">Method</h2>
              <p className="mt-1 text-sm text-ink-500">{steps.length} steps. Tap a timer to start it.</p>
            </div>
            <Link to={`/recipes/${recipe.id}/cook`} className="btn-ghost btn-sm"><Play size={14} />Cook mode</Link>
          </div>
          <ol className="space-y-3">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-4 rounded-2xl bg-white p-4 ring-1 ring-ink-200/70 sm:p-5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-900 font-display text-sm font-semibold text-white">{i + 1}</span>
                <div className="flex-1 pt-0.5">
                  <p className="text-[15px] leading-relaxed text-ink-800">{s.text}</p>
                  {s.time > 0 && <div className="mt-3"><StepTimer minutes={s.time} /></div>}
                </div>
              </li>
            ))}
          </ol>

          {recipe.notes && (
            <div className="mt-6 flex gap-3 rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200">
              <Lightbulb className="shrink-0 text-amber-600" size={20} />
              <div>
                <p className="text-sm font-semibold text-amber-900">Cook's tip</p>
                <p className="mt-1 text-sm leading-relaxed text-amber-900/90">{recipe.notes}</p>
              </div>
            </div>
          )}

          {recipe.source_url?.startsWith('http') && (
            <a href={recipe.source_url} target="_blank" rel="noopener noreferrer"
              className="mt-6 flex items-center gap-3 rounded-2xl bg-white p-4 text-sm ring-1 ring-ink-200/70 transition hover:ring-ink-300">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-100"><Play size={16} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">Watch the original video</span>
                <span className="block truncate text-ink-500">{recipe.source_url}</span>
              </span>
              <ExternalLink size={16} className="text-ink-400" />
            </a>
          )}
        </div>
      </div>

      {/* ── Cooked it ── */}
      {!isLocal && (
        <section id="cooked" className="container-page mt-16 scroll-mt-24">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-2xl font-semibold"><Users size={22} className="text-herb-600" />Who cooked this</h2>
              <p className="mt-1 text-sm text-ink-500">{cooks.data?.length ? `${cooks.data.length} ${cooks.data.length === 1 ? 'cook has' : 'cooks have'} made it` : 'Be the first to make it!'}</p>
            </div>
            <button onClick={() => requireAuth('cook') && setCookOpen(true)} className="btn-dark"><Camera size={16} />I cooked this</button>
          </div>
          {cooks.data?.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {cooks.data.map(c => <CookPostCard key={c.id} cook={c} showRecipe={false} onDelete={removeCook} />)}
            </div>
          ) : !cooks.loading && (
            <button onClick={() => requireAuth('cook') && setCookOpen(true)}
              className="flex w-full flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-ink-200 py-10 text-sm text-ink-500 transition hover:border-herb-300 hover:text-herb-700">
              <Camera size={24} />Made it? Share a photo. It's the best way to help other beginners.
            </button>
          )}
          <CookedThisModal open={cookOpen} onClose={() => setCookOpen(false)} recipe={recipe}
            onPosted={c => cooks.setData(cs => [c, ...(cs ?? [])])} />
        </section>
      )}

      {!isLocal && (
        <div className="container-page mt-16 max-w-3xl">
          <Comments recipeId={recipe.id} />
        </div>
      )}
    </article>
  )
}

