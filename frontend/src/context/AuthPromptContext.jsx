import { createContext, useCallback, useContext, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChefHat, Heart, Bookmark, Users, Camera } from 'lucide-react'
import { Modal } from '../components/ui'
import { useAuth } from './AuthContext'

const Ctx = createContext(() => true)

const REASONS = {
  like: 'Like recipes and let cooks know you loved them.',
  save: 'Save recipes to your kitchen so you can find them later.',
  comment: 'Join the conversation and ask cooks questions.',
  follow: 'Follow cooks to fill your feed with their recipes.',
  cook: 'Share a photo of what you made and inspire others.',
  limit: "You've used your 3 free extractions. Create a free account for unlimited recipes. The ones you already made come with you.",
  default: 'Create a free account to save recipes, follow cooks and share what you make.',
}

export function AuthPromptProvider({ children }) {
  const { user } = useAuth()
  const location = useLocation()
  const [reason, setReason] = useState(null)

  /** Returns true when signed in; otherwise opens the prompt and returns false. */
  const requireAuth = useCallback((why = 'default') => {
    if (user) return true
    setReason(why)
    return false
  }, [user])

  const next = encodeURIComponent(location.pathname + location.search)

  return (
    <Ctx.Provider value={requireAuth}>
      {children}
      <Modal open={Boolean(reason)} onClose={() => setReason(null)} title="" size="sm">
        <div className="-mt-4 text-center">
          <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-50 text-brand-500">
            <ChefHat size={30} />
          </span>
          <h3 className="text-2xl font-semibold">{reason === 'limit' ? 'Keep cooking with a free account' : 'Join the kitchen'}</h3>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-ink-600">{REASONS[reason] ?? REASONS.default}</p>
          <ul className="mx-auto mt-5 grid max-w-xs grid-cols-2 gap-2 text-left text-xs font-medium text-ink-600">
            {[[Heart, 'Like & comment'], [Bookmark, 'Save recipes'], [Users, 'Follow cooks'], [Camera, 'Share your cooks']].map(([I, t]) => (
              <li key={t} className="flex items-center gap-2 rounded-xl bg-ink-50 px-3 py-2"><I size={14} className="text-brand-500" />{t}</li>
            ))}
          </ul>
          <div className="mt-6 flex flex-col gap-2">
            <Link to={`/signup?next=${next}`} onClick={() => setReason(null)} className="btn-primary btn-lg">Create free account</Link>
            <Link to={`/login?next=${next}`} onClick={() => setReason(null)} className="btn-ghost">I already have an account</Link>
          </div>
        </div>
      </Modal>
    </Ctx.Provider>
  )
}

export const useRequireAuth = () => useContext(Ctx)
