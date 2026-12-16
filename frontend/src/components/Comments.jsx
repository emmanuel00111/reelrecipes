import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, Send, Trash2 } from 'lucide-react'
import { Avatar, ErrorState, Spinner } from './ui'
import { addComment, deleteComment, fetchComments } from '../lib/data'
import { timeAgo } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useRequireAuth } from '../context/AuthPromptContext'
import { useToast } from '../context/ToastContext'

export default function Comments({ recipeId, onCountChange }) {
  const { user, profile } = useAuth()
  const requireAuth = useRequireAuth()
  const toast = useToast()
  const [comments, setComments] = useState(null)
  const [error, setError] = useState(null)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => {
    setError(null)
    fetchComments(recipeId).then(setComments).catch(setError)
  }
  useEffect(load, [recipeId])
  useEffect(() => { if (comments) onCountChange?.(comments.length) }, [comments, onCountChange])

  async function submit(e) {
    e.preventDefault()
    if (!requireAuth('comment') || !body.trim()) return
    setBusy(true)
    try {
      const c = await addComment(user.id, recipeId, body)
      setComments(cs => [...cs, c]); setBody('')
    } catch (err) { toast(err.message, { tone: 'error' }) } finally { setBusy(false) }
  }

  async function remove(id) {
    const prev = comments
    setComments(cs => cs.filter(c => c.id !== id))
    try { await deleteComment(id) } catch (err) { setComments(prev); toast(err.message, { tone: 'error' }) }
  }

  return (
    <section aria-labelledby="comments-title">
      <h2 id="comments-title" className="mb-4 flex items-center gap-2 text-2xl font-semibold">
        Questions &amp; tips {comments && <span className="font-sans text-base font-medium text-ink-400">{comments.length}</span>}
      </h2>

      <form onSubmit={submit} className="mb-6 flex items-start gap-3">
        <Avatar profile={profile ?? { username: 'guest', display_name: '?' }} size={36} />
        <div className="flex-1">
          <textarea
            value={body}
            onChange={e => setBody(e.target.value)}
            onFocus={() => requireAuth('comment')}
            onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e) }}
            maxLength={1000}
            rows={2}
            placeholder={user ? 'Ask a question or share a tip…' : 'Log in to join the conversation'}
            className="input resize-none text-sm"
          />
          {body.trim() && (
            <div className="mt-2 flex justify-end">
              <button disabled={busy} className="btn-dark btn-sm">{busy ? <Spinner size={14} /> : <Send size={14} />}Post</button>
            </div>
          )}
        </div>
      </form>

      {error ? <ErrorState error={error} onRetry={load} />
        : !comments ? <div className="flex justify-center py-6 text-ink-400"><Spinner /></div>
          : comments.length === 0 ? (
            <p className="flex items-center gap-2 rounded-2xl bg-ink-50 px-4 py-5 text-sm text-ink-500">
              <MessageCircle size={18} /> No comments yet. Got a question? Ask it, there are no silly ones here.
            </p>
          ) : (
            <ul className="space-y-5">
              {comments.map(c => (
                <li key={c.id} className="group flex gap-3">
                  <Avatar profile={c.user} size={36} link />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <Link to={`/u/${c.user?.username}`} className="font-semibold hover:underline">{c.user?.display_name}</Link>
                      <span className="text-ink-400"> · {timeAgo(c.created_at)}</span>
                    </p>
                    <p className="mt-0.5 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink-700">{c.body}</p>
                  </div>
                  {user?.id === c.user_id && (
                    <button onClick={() => remove(c.id)} className="btn-icon h-8 w-8 text-ink-400 opacity-0 hover:text-brand-600 group-hover:opacity-100 focus:opacity-100" aria-label="Delete comment">
                      <Trash2 size={15} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
    </section>
  )
}
