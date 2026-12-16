import { useMemo } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Bookmark, BookOpen, Check, Plus, ShoppingBasket, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import RecipeCard from '../components/RecipeCard'
import { EmptyState, ErrorState, PageLoader, RecipeCardSkeleton, Tabs } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useAsync } from '../hooks/useAsync'
import { useReactions } from '../hooks/useReactions'
import { useShoppingList } from '../hooks/useShoppingList'
import { fetchMyRecipes, fetchSaved } from '../lib/data'

function RecipeGrid({ query, empty, showPrivacy }) {
  const reactions = useReactions((query.data ?? []).map(r => r.id))
  if (query.error) return <ErrorState error={query.error} onRetry={query.reload} />
  if (query.loading) return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map(i => <RecipeCardSkeleton key={i} />)}</div>
  if (!query.data.length) return empty
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {query.data.map(r => <RecipeCard key={r.id} recipe={r} reactions={reactions} showPrivacy={showPrivacy} showAuthor={!showPrivacy} />)}
    </div>
  )
}

export function ShoppingList() {
  const { items, toggle, remove, clearDone, clearAll } = useShoppingList()
  const groups = useMemo(() => {
    const g = new Map()
    for (const i of items) {
      if (!g.has(i.recipeId)) g.set(i.recipeId, { title: i.recipeTitle, id: i.recipeId, items: [] })
      g.get(i.recipeId).items.push(i)
    }
    return [...g.values()]
  }, [items])
  const done = items.filter(i => i.done).length

  if (!items.length) {
    return (
      <EmptyState icon={ShoppingBasket} title="Your shopping list is empty" action={<Link to="/" className="btn-dark">Find a recipe</Link>}>
        On any recipe, tick what you already have and tap “Add to shopping list”. We'll group everything by recipe.
      </EmptyState>
    )
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{items.length - done} to buy · {done} in the basket</p>
        <div className="flex gap-2">
          {done > 0 && <button onClick={clearDone} className="btn-secondary btn-sm"><Check size={14} />Clear checked</button>}
          <button onClick={() => window.confirm('Clear the whole list?') && clearAll()} className="btn-ghost btn-sm"><Trash2 size={14} />Clear all</button>
        </div>
      </div>
      <div className="space-y-5">
        {groups.map(g => (
          <section key={g.id} className="card overflow-hidden">
            <Link to={`/recipes/${g.id}`} className="block border-b border-ink-100 bg-ink-50/60 px-4 py-3 font-display font-semibold hover:text-brand-700">{g.title}</Link>
            <ul className="divide-y divide-ink-100">
              {g.items.map(i => (
                <li key={i.id} className="group flex items-center gap-3 px-4 py-3">
                  <button onClick={() => toggle(i.id)} aria-pressed={i.done} aria-label={`Mark ${i.name} ${i.done ? 'not bought' : 'bought'}`}
                    className={clsx('flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition',
                      i.done ? 'border-herb-500 bg-herb-500 text-white' : 'border-ink-300 hover:border-ink-400')}>
                    {i.done && <Check size={13} strokeWidth={3} />}
                  </button>
                  <span className={clsx('flex-1 text-[15px]', i.done && 'text-ink-400 line-through')}>
                    {i.qty && <span className="font-semibold">{i.qty} </span>}{i.name}
                  </span>
                  <button onClick={() => remove(i.id)} className="btn-icon h-8 w-8 text-ink-400 opacity-0 hover:text-brand-600 group-hover:opacity-100 focus:opacity-100" aria-label={`Remove ${i.name}`}>
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

export default function Kitchen() {
  const { user, loading, importVersion } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const tab = pathname.endsWith('/saved') ? 'saved' : pathname.endsWith('/shopping') ? 'shopping' : 'recipes'

  const mine = useAsync(() => (user ? fetchMyRecipes(user.id) : []), [user?.id, importVersion])
  const saved = useAsync(() => (user && tab === 'saved' ? fetchSaved(user.id) : []), [user?.id, tab])
  const shopping = useShoppingList()

  if (loading) return <PageLoader />
  if (!user && tab !== 'shopping') return <Navigate to={`/login?next=${pathname}`} replace />

  return (
    <div className="container-page py-8 md:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">My kitchen</p>
          <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">Everything you're cooking</h1>
        </div>
        <Link to="/new" className="btn-primary"><Plus size={16} />New recipe</Link>
      </div>

      <Tabs className="mb-8" value={tab} onChange={v => navigate(v === 'recipes' ? '/kitchen' : `/kitchen/${v}`)} tabs={[
        { value: 'recipes', label: 'My recipes', icon: BookOpen, count: mine.data?.length },
        { value: 'saved', label: 'Saved', icon: Bookmark },
        { value: 'shopping', label: 'Shopping list', icon: ShoppingBasket, count: shopping.items.filter(i => !i.done).length || undefined },
      ]} />

      {tab === 'recipes' && (
        <RecipeGrid query={mine} showPrivacy empty={
          <EmptyState icon={BookOpen} title="No recipes yet" action={<Link to="/new" className="btn-primary"><Plus size={16} />Turn a video into a recipe</Link>}>
            Paste a link to any cooking video and we'll write it up as a step-by-step recipe.
          </EmptyState>
        } />
      )}
      {tab === 'saved' && (
        <RecipeGrid query={saved} empty={
          <EmptyState icon={Bookmark} title="Nothing saved yet" action={<Link to="/" className="btn-dark">Browse the feed</Link>}>
            Tap the bookmark on any recipe to keep it here for later.
          </EmptyState>
        } />
      )}
      {tab === 'shopping' && <ShoppingList />}
    </div>
  )
}
