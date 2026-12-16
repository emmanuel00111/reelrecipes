import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Compass, Users, Link2, ListChecks, Camera, ArrowRight, Clock, Leaf, Gauge, Flame } from 'lucide-react'
import clsx from 'clsx'
import ExtractPanel from '../components/ExtractPanel'
import RecipeCard from '../components/RecipeCard'
import { CookPostCard } from '../components/CookPosts'
import { Avatar, EmptyState, ErrorState, RecipeCardSkeleton, Tabs } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useAsync } from '../hooks/useAsync'
import { useReactions } from '../hooks/useReactions'
import { useGuestRecipes } from '../hooks/useGuestRecipes'
import { fetchDiscover, fetchFollowingFeed, fetchRecentCooks, fetchSuggestedCooks } from '../lib/data'
import { count } from '../lib/format'
import FollowButton from '../components/FollowButton'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'easy', label: 'Beginner friendly', icon: Gauge, test: r => r.difficulty === 'easy' },
  { id: 'quick', label: 'Under 30 min', icon: Clock, test: r => r.total_time && r.total_time <= 30 },
  { id: 'veg', label: 'Vegetarian', icon: Leaf, test: r => r.tags?.some(t => ['vegetarian', 'vegan'].includes(t)) },
  { id: 'popular', label: 'Most loved', icon: Flame },
]

function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-ink-200/60">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-herb-200/40 blur-3xl" />
      <div className="container-page relative grid items-center gap-10 py-12 md:py-20 lg:grid-cols-[1.1fr_.9fr]">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-700 shadow-sm ring-1 ring-ink-200">
            <span className="h-1.5 w-1.5 rounded-full bg-herb-500" /> For people who are new to cooking
          </span>
          <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.05] text-ink-900 sm:text-5xl lg:text-6xl">
            Saw it in a reel? <span className="italic text-brand-600">Cook it tonight.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-600">
            Paste any cooking video and get a calm, step-by-step recipe with timers, a shopping list and a hands-free cook mode. Then share what you made with cooks just like you.
          </p>
          <div className="mt-8 max-w-2xl"><ExtractPanel /></div>
          <p className="mt-3 text-xs text-ink-500">Works with YouTube, TikTok and Instagram Reels. 3 free recipes, no account needed.</p>
        </div>
        <HeroCollage />
      </div>
      <div className="container-page relative grid gap-4 pb-12 sm:grid-cols-3">
        {[
          [Link2, 'Paste a link', 'We pull out ingredients, amounts and every step from the video.'],
          [ListChecks, 'Cook step by step', 'Big-text cook mode with built-in timers. No more pausing videos with oily hands.'],
          [Camera, 'Share your cook', 'Post a photo of your version, get tips and follow cooks you like.'],
        ].map(([Icon, title, body], i) => (
          <div key={title} className="flex gap-4 rounded-2xl bg-white/70 p-5 ring-1 ring-ink-200/60">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-900 font-display text-white">{i + 1}</span>
            <div>
              <p className="flex items-center gap-1.5 font-semibold"><Icon size={16} className="text-brand-500" />{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-600">{body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function HeroCollage() {
  const { data } = useAsync(() => fetchDiscover({ limit: 3 }), [])
  const imgs = data?.slice(0, 3) ?? []
  return (
    <div className="relative mx-auto hidden h-[440px] w-full max-w-md lg:block" aria-hidden>
      {imgs.map((r, i) => (
        <Link to={`/recipes/${r.id}`} key={r.id}
          className={clsx('absolute overflow-hidden rounded-3xl border-4 border-white bg-ink-100 shadow-lift transition hover:z-10 hover:scale-[1.02]',
            i === 0 && 'left-0 top-6 h-64 w-56 -rotate-6',
            i === 1 && 'right-0 top-0 h-72 w-60 rotate-3',
            i === 2 && 'bottom-0 left-20 h-52 w-64 -rotate-1')}>
          <img src={r.image_url} alt="" className="h-full w-full object-cover" />
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-900/80 to-transparent p-3 pt-10 font-display text-sm font-semibold text-white">{r.title}</span>
        </Link>
      ))}
      {!imgs.length && [0, 1, 2].map(i => <div key={i} className="skeleton absolute h-60 w-56 rounded-3xl" style={{ left: i * 70, top: i * 60 }} />)}
    </div>
  )
}

function GuestRecipes() {
  const { recipes } = useGuestRecipes()
  if (!recipes.length) return null
  return (
    <section className="container-page pt-10">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Your recipes</h2>
          <p className="text-sm text-ink-500">Saved on this device. <Link to="/signup" className="font-semibold text-brand-600 hover:underline">Create an account</Link> to keep them forever.</p>
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {recipes.map(r => <RecipeCard key={r.id} recipe={r} showAuthor={false} showPrivacy />)}
      </div>
    </section>
  )
}

function CommunityCooks() {
  const { data, loading } = useAsync(() => fetchRecentCooks({ limit: 10 }), [])
  if (!loading && !data?.length) return null
  return (
    <section className="pt-10">
      <div className="container-page mb-4 flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Fresh from the community</h2>
          <p className="text-sm text-ink-500">Real people, real kitchens, real first attempts.</p>
        </div>
      </div>
      <div className="container-page">
        <div className="scrollbar-hide -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
          {loading ? [0, 1, 2, 3].map(i => <div key={i} className="skeleton aspect-[4/5] w-60 shrink-0 rounded-2xl" />)
            : data.map(c => <div key={c.id} className="w-60 shrink-0 snap-start"><CookPostCard cook={c} /></div>)}
        </div>
      </div>
    </section>
  )
}

function SuggestedCooks() {
  const { user } = useAuth()
  const { data } = useAsync(() => fetchSuggestedCooks(user?.id), [user?.id])
  if (!data?.length) return null
  return (
    <div className="card p-5">
      <h3 className="text-lg font-semibold">Cooks to follow</h3>
      <ul className="mt-4 space-y-4">
        {data.map(p => (
          <li key={p.id} className="flex items-center gap-3">
            <Avatar profile={p} size={40} link />
            <div className="min-w-0 flex-1">
              <Link to={`/u/${p.username}`} className="block truncate text-sm font-semibold hover:underline">{p.display_name}</Link>
              <p className="truncate text-xs text-ink-500">{p.recipeCount} recipes · {p.cooking_level}</p>
            </div>
            <FollowButton profileId={p.id} size="sm" />
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Home() {
  const { user, profile } = useAuth()
  const [tab, setTab] = useState('discover')
  const [filter, setFilter] = useState('all')

  const feed = useAsync(
    () => (tab === 'following' && user ? fetchFollowingFeed(user.id) : fetchDiscover()),
    [tab, user?.id],
  )
  const recipes = useMemo(() => {
    let list = feed.data ?? []
    const f = FILTERS.find(x => x.id === filter)
    if (f?.test) list = list.filter(f.test)
    if (filter === 'popular') list = [...list].sort((a, b) => count(b.likes) - count(a.likes))
    return list
  }, [feed.data, filter])
  const reactions = useReactions(recipes.map(r => r.id))

  return (
    <>
      {user ? (
        <section className="border-b border-ink-200/60 bg-gradient-to-b from-brand-50/60 to-transparent">
          <div className="container-page py-8 md:py-10">
            <p className="eyebrow">Welcome back</p>
            <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">What are we cooking, {profile?.display_name?.split(' ')[0] ?? 'chef'}?</h1>
            <div className="mt-6 max-w-3xl"><ExtractPanel /></div>
          </div>
        </section>
      ) : <Hero />}

      {!user && <GuestRecipes />}
      <CommunityCooks />

      <section className="container-page pt-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-semibold">{tab === 'following' ? 'From cooks you follow' : 'Discover recipes'}</h2>
            <p className="mt-1 text-sm text-ink-500">Shared by the community, tested in real kitchens.</p>
          </div>
          {user && (
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'discover', label: 'Discover', icon: Compass }, { value: 'following', label: 'Following', icon: Users }]} />
          )}
        </div>

        <div className="scrollbar-hide -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {FILTERS.map(f => (
            <button key={f.id} onClick={() => setFilter(f.id)}
              className={clsx('inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                filter === f.id ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 bg-white text-ink-600 hover:border-ink-300')}>
              {f.icon && <f.icon size={14} />}{f.label}
            </button>
          ))}
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
          <div>
            {feed.error ? <ErrorState error={feed.error} onRetry={feed.reload} />
              : feed.loading ? (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[...Array(6)].map((_, i) => <RecipeCardSkeleton key={i} />)}</div>
              ) : recipes.length === 0 ? (
                tab === 'following' && !feed.data?.length ? (
                  <EmptyState icon={Users} title="Your feed is quiet" action={<button onClick={() => setTab('discover')} className="btn-dark">Discover cooks <ArrowRight size={16} /></button>}>
                    Follow a few cooks and their new recipes will show up here.
                  </EmptyState>
                ) : (
                  <EmptyState title="Nothing matches that filter" action={<button onClick={() => setFilter('all')} className="btn-secondary">Show everything</button>}>
                    Try another filter, or paste a video above to add a recipe of your own.
                  </EmptyState>
                )
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {recipes.map((r, i) => <div key={r.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}><RecipeCard recipe={r} reactions={reactions} /></div>)}
                </div>
              )}
          </div>
          <aside className="hidden space-y-6 lg:block">
            <SuggestedCooks />
            <div className="rounded-2xl bg-ink-900 p-5 text-white">
              <p className="font-display text-lg font-semibold">New to cooking?</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-300">Start with anything marked <span className="font-semibold text-herb-300">Easy</span>. They use few ingredients and simple techniques.</p>
              <button onClick={() => setFilter('easy')} className="btn mt-4 bg-white text-ink-900 hover:bg-ink-100 btn-sm">Show easy recipes</button>
            </div>
          </aside>
        </div>
      </section>
    </>
  )
}
