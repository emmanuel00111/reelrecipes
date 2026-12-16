import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, ImageOff, Trash2, Upload } from 'lucide-react'
import { Avatar, Modal, Spinner } from './ui'
import { timeAgo } from '../lib/format'
import { createCook } from '../lib/data'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export function CookPostCard({ cook, showRecipe = true, onDelete }) {
  const { user } = useAuth()
  const [broken, setBroken] = useState(false)
  return (
    <figure className="group card w-full overflow-hidden">
      <div className="relative aspect-square bg-ink-100">
        {broken
          ? <div className="flex h-full items-center justify-center text-ink-400"><ImageOff /></div>
          : <img src={cook.photo_url} alt={`${cook.user?.display_name}'s ${cook.recipe?.title ?? 'dish'}`} loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover" />}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-herb-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
          <Camera size={12} /> Cooked it
        </span>
        {onDelete && user?.id === cook.user_id && (
          <button onClick={() => onDelete(cook)} className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-ink-600 opacity-0 shadow-sm transition hover:text-brand-600 group-hover:opacity-100 focus:opacity-100" aria-label="Delete post">
            <Trash2 size={15} />
          </button>
        )}
      </div>
      <figcaption className="p-3.5">
        <div className="flex items-center gap-2">
          <Avatar profile={cook.user} size={26} link />
          <div className="min-w-0 flex-1 text-sm leading-tight">
            <Link to={`/u/${cook.user?.username}`} className="font-semibold hover:underline">{cook.user?.display_name}</Link>
            <span className="text-ink-400"> · {timeAgo(cook.created_at)}</span>
          </div>
        </div>
        {showRecipe && cook.recipe && (
          <Link to={`/recipes/${cook.recipe.id}`} className="mt-2 block text-sm font-semibold text-brand-700 hover:underline line-clamp-1">{cook.recipe.title}</Link>
        )}
        {cook.caption && <p className="mt-1 text-sm leading-relaxed text-ink-600 line-clamp-3">{cook.caption}</p>}
      </figcaption>
    </figure>
  )
}

export function CookedThisModal({ open, onClose, recipe, onPosted }) {
  const { user } = useAuth()
  const toast = useToast()
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const inputRef = useRef()

  function pick(f) {
    setError(null)
    if (!f) return
    if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(f.type)) { setError('Please choose a JPG, PNG or WebP photo.'); return }
    if (f.size > 15 * 1024 * 1024) { setError('That photo is over 15 MB.'); return }
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  async function submit(e) {
    e.preventDefault()
    if (!file) { setError('Add a photo of your dish first.'); return }
    setBusy(true)
    try {
      const cook = await createCook(user.id, recipe.id, file, caption)
      toast('Posted! Nice cooking 👩‍🍳')
      onPosted?.(cook)
      setFile(null); setPreview(null); setCaption(''); onClose()
    } catch (err) {
      setError(err.message ?? 'Upload failed')
    } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="I cooked this!">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-600">Share a photo of your <span className="font-semibold text-ink-900">{recipe?.title}</span>. Messy plates welcome, everyone starts somewhere.</p>
        <button type="button" onClick={() => inputRef.current.click()}
          className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-ink-200 bg-ink-50 text-ink-500 transition hover:border-brand-300 hover:text-brand-600">
          {preview ? <img src={preview} alt="Your dish" className="h-full w-full object-cover" />
            : <span className="flex flex-col items-center gap-2 text-sm font-medium"><Upload size={24} />Choose a photo</span>}
        </button>
        <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={e => pick(e.target.files[0])} />
        <div>
          <label className="label" htmlFor="caption">How did it go? <span className="font-normal text-ink-400">(optional)</span></label>
          <textarea id="caption" value={caption} onChange={e => setCaption(e.target.value)} maxLength={500} rows={3} className="input resize-none"
            placeholder="Any swaps, tips or lessons learned?" />
        </div>
        {error && <p role="alert" className="text-sm text-brand-700">{error}</p>}
        <button disabled={busy} className="btn-primary btn-lg w-full">{busy ? <Spinner /> : <Camera size={18} />}Share my cook</button>
      </form>
    </Modal>
  )
}
