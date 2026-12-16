import { useEffect, useState } from 'react'
import { Check, Plus } from 'lucide-react'
import clsx from 'clsx'
import { supabase } from '../lib/supabase'
import { setFollow } from '../lib/data'
import { useAuth } from '../context/AuthContext'
import { useRequireAuth } from '../context/AuthPromptContext'
import { useToast } from '../context/ToastContext'

export default function FollowButton({ profileId, initial, onChange, size = 'md' }) {
  const { user } = useAuth()
  const requireAuth = useRequireAuth()
  const toast = useToast()
  const [following, setFollowing] = useState(initial ?? false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (initial !== undefined) { setFollowing(initial); return }
    if (!user) { setFollowing(false); return }
    supabase.from('follows').select('follower_id', { count: 'exact', head: true })
      .match({ follower_id: user.id, following_id: profileId })
      .then(({ count }) => setFollowing((count ?? 0) > 0))
  }, [user, profileId, initial])

  if (user?.id === profileId) return null

  async function toggle() {
    if (!requireAuth('follow')) return
    const next = !following
    setFollowing(next); setBusy(true); onChange?.(next)
    try { await setFollow(user.id, profileId, next) } catch (e) {
      setFollowing(!next); onChange?.(!next); toast(e.message, { tone: 'error' })
    } finally { setBusy(false) }
  }

  return (
    <button onClick={toggle} disabled={busy} aria-pressed={following}
      className={clsx(following ? 'btn-secondary' : 'btn-dark', size === 'sm' && 'btn-sm')}>
      {following ? <><Check size={size === 'sm' ? 14 : 16} />Following</> : <><Plus size={size === 'sm' ? 14 : 16} />Follow</>}
    </button>
  )
}
