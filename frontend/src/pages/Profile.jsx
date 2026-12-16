import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BookOpen, Camera, Pencil, UserRound } from 'lucide-react'
import { Avatar, EmptyState, ErrorState, Modal, PageLoader, RecipeCardSkeleton, Spinner, Tabs } from '../components/ui'
import RecipeCard from '../components/RecipeCard'
import FollowButton from '../components/FollowButton'
import { CookPostCard } from '../components/CookPosts'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../hooks/useAsync'
import { useReactions } from '../hooks/useReactions'
import { fetchProfileByUsername, fetchProfileStats, fetchPublicRecipesBy, fetchRecentCooks, updateProfile } from '../lib/data'

const LEVELS = [
  ['beginner', 'Beginner', 'Just getting started'],
  ['home cook', 'Home cook', 'Comfortable with the basics'],
  ['confident', 'Confident', 'Happy to improvise'],
]

function EditProfile({ open, onClose, profile, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState({ display_name: profile.display_name ?? '', bio: profile.bio ?? '', cooking_level: profile.cooking_level })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function save(e) {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const p = await updateProfile(profile.id, { display_name: form.display_name.trim() || profile.username, bio: form.bio.trim() || null, cooking_level: form.cooking_level })
      onSaved(p); toast('Profile updated'); onClose()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Edit profile">
      <form onSubmit={save} className="space-y-4">
        <div>
          <label className="label" htmlFor="dn">Display name</label>
          <input id="dn" className="input" maxLength={60} value={form.display_name} onChange={e => setForm(f => ({ ...f, display_name: e.target.value }))} />
        </div>
        <div>
          <label className="label" htmlFor="bio">Bio</label>
          <textarea id="bio" className="input resize-none" rows={3} maxLength={280} value={form.bio}
            placeholder="What do you love to cook? What are you learning?" onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} />
          <p className="mt-1 text-right text-xs text-ink-400">{form.bio.length}/280</p>
        </div>
        <fieldset>
          <legend className="label">Cooking level</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {LEVELS.map(([v, l, h]) => (
              <label key={v} className={`cursor-pointer rounded-xl border p-3 text-sm transition ${form.cooking_level === v ? 'border-brand-400 bg-brand-50' : 'border-ink-200 hover:border-ink-300'}`}>
                <input type="radio" name="lvl" value={v} checked={form.cooking_level === v} onChange={() => setForm(f => ({ ...f, cooking_level: v }))} className="sr-only" />
                <span className="block font-semibold">{l}</span><span className="text-xs text-ink-500">{h}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-sm text-brand-700">{error}</p>}
        <button disabled={busy} className="btn-primary w-full">{busy && <Spinner size={16} />}Save changes</button>
      </form>
    </Modal>
  )
}

export default function Profile() {
  const { username } = useParams()
  const { user, setProfile: setMyProfile } = useAuth()
  const [tab, setTab] = useState('recipes')
  const [editing, setEditing] = useState(false)

  const profileQ = useAsync(() => fetchProfileByUsername(username), [username])
  const profile = profileQ.data
  const stats = useAsync(() => (profile ? fetchProfileStats(profile.id, user?.id) : null), [profile?.id, user?.id])
  const recipes = useAsync(() => (profile ? fetchPublicRecipesBy(profile.id) : []), [profile?.id])
  const cooks = useAsync(() => (profile ? fetchRecentCooks({ userId: profile.id, limit: 48 }) : []), [profile?.id])
  const reactions = useReactions((recipes.data ?? []).map(r => r.id))

  if (profileQ.loading) return <PageLoader />
  if (profileQ.error) return <div className="container-page py-16"><ErrorState error={profileQ.error} onRetry={profileQ.reload} /></div>
  if (!profile) {
    return <div className="container-page py-16"><EmptyState icon={UserRound} title="Cook not found" action={<Link to="/" className="btn-dark">Back to the feed</Link>}>No one goes by @{username} yet.</EmptyState></div>
  }

  const isMe = user?.id === profile.id
  const s = stats.data

  return (
    <div>
      <section className="border-b border-ink-200/60 bg-gradient-to-b from-herb-50/70 to-transparent">
        <div className="container-page flex flex-col gap-6 py-10 sm:flex-row sm:items-center">
          <Avatar profile={profile} size={112} className="ring-4 ring-white shadow-card" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-semibold sm:text-4xl">{profile.display_name}</h1>
              <span className="chip bg-white capitalize ring-1 ring-ink-200">{profile.cooking_level}</span>
            </div>
            <p className="mt-1 text-sm text-ink-500">@{profile.username}</p>
            {profile.bio && <p className="mt-3 max-w-xl leading-relaxed text-ink-700">{profile.bio}</p>}
            <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {[['recipes', 'recipes'], ['cooked', 'cooked'], ['followers', 'followers'], ['following', 'following']].map(([k, l]) => (
                <div key={k} className="flex items-baseline gap-1.5">
                  <dt className="sr-only">{l}</dt>
                  <dd className="font-display text-xl font-semibold text-ink-900">{s ? s[k] : '–'}</dd>
                  <span className="text-ink-500">{l}</span>
                </div>
              ))}
            </dl>
          </div>
          <div className="flex gap-2">
            {isMe ? (
              <button onClick={() => setEditing(true)} className="btn-secondary"><Pencil size={16} />Edit profile</button>
            ) : s && (
              <FollowButton profileId={profile.id} initial={s.isFollowing}
                onChange={on => stats.setData(d => ({ ...d, isFollowing: on, followers: d.followers + (on ? 1 : -1) }))} />
            )}
          </div>
        </div>
      </section>

      <section className="container-page pt-8">
        <Tabs className="mb-6" value={tab} onChange={setTab} tabs={[
          { value: 'recipes', label: 'Recipes', icon: BookOpen, count: s?.recipes },
          { value: 'cooked', label: 'Cooked', icon: Camera, count: s?.cooked },
        ]} />

        {tab === 'recipes' ? (
          recipes.loading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map(i => <RecipeCardSkeleton key={i} />)}</div>
            : recipes.data.length === 0 ? (
              <EmptyState icon={BookOpen} title={isMe ? 'Share your first recipe' : 'No shared recipes yet'}
                action={isMe && <Link to="/kitchen" className="btn-dark">Go to my kitchen</Link>}>
                {isMe ? 'Recipes you extract are private until you share them. Open one and tap “Share to community”.' : `${profile.display_name} hasn't shared any recipes yet.`}
              </EmptyState>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {recipes.data.map(r => <RecipeCard key={r.id} recipe={r} reactions={reactions} showAuthor={false} />)}
              </div>
            )
        ) : cooks.loading ? <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton aspect-square rounded-2xl" />)}</div>
          : cooks.data.length === 0 ? (
            <EmptyState icon={Camera} title="Nothing cooked yet">
              {isMe ? 'After you make a recipe, tap “I cooked this” to share a photo.' : `When ${profile.display_name} shares a cook, it'll show up here.`}
            </EmptyState>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {cooks.data.map(c => <CookPostCard key={c.id} cook={c} />)}
            </div>
          )}
      </section>

      {isMe && editing && (
        <EditProfile open={editing} onClose={() => setEditing(false)} profile={profile}
          onSaved={p => { profileQ.setData(p); setMyProfile(p) }} />
      )}
    </div>
  )
}
