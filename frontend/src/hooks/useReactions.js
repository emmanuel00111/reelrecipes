import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useRequireAuth } from '../context/AuthPromptContext'
import { useToast } from '../context/ToastContext'
import { fetchMyReactions, setLike, setSave } from '../lib/data'

/**
 * Like/save state for a set of recipes, with optimistic updates.
 * Returns helpers that cards use: isLiked(id), isSaved(id), likeDelta(id), toggleLike(id), toggleSave(id)
 */
export function useReactions(recipeIds) {
  const { user } = useAuth()
  const requireAuth = useRequireAuth()
  const toast = useToast()
  const [liked, setLiked] = useState(new Set())
  const [saved, setSaved] = useState(new Set())
  const [base, setBase] = useState({ liked: new Set(), saved: new Set() })
  const key = recipeIds.join(',')

  useEffect(() => {
    let alive = true
    const ids = key ? key.split(',').filter(id => !id.startsWith('local-')) : []
    if (!user || !ids.length) { setLiked(new Set()); setSaved(new Set()); setBase({ liked: new Set(), saved: new Set() }); return }
    fetchMyReactions(user.id, ids).then(r => {
      if (!alive) return
      setLiked(r.liked); setSaved(r.saved); setBase(r)
    }).catch(() => {})
    return () => { alive = false }
  }, [user, key])

  const flip = (set, id) => { const n = new Set(set); n.has(id) ? n.delete(id) : n.add(id); return n }

  const toggleLike = useCallback(async (id) => {
    if (!requireAuth('like')) return
    const on = !liked.has(id)
    setLiked(s => flip(s, id))
    try { await setLike(user.id, id, on) } catch (e) {
      setLiked(s => flip(s, id)); toast(e.message ?? 'Could not update like', { tone: 'error' })
    }
  }, [liked, user, requireAuth, toast])

  const toggleSave = useCallback(async (id) => {
    if (!requireAuth('save')) return
    const on = !saved.has(id)
    setSaved(s => flip(s, id))
    try {
      await setSave(user.id, id, on)
      toast(on ? 'Saved to your kitchen' : 'Removed from saved')
    } catch (e) {
      setSaved(s => flip(s, id)); toast(e.message ?? 'Could not update', { tone: 'error' })
    }
  }, [saved, user, requireAuth, toast])

  return {
    isLiked: id => liked.has(id),
    isSaved: id => saved.has(id),
    // The server count already includes the user's own like as of page load.
    likeDelta: id => (liked.has(id) ? 1 : 0) - (base.liked.has(id) ? 1 : 0),
    toggleLike,
    toggleSave,
  }
}
