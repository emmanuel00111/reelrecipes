import { Link } from 'react-router-dom'
import { Heart, Bookmark, Clock, MessageCircle, Lock, Camera } from 'lucide-react'
import clsx from 'clsx'
import { Avatar, DifficultyBadge, RecipeImage } from './ui'
import PlatformBadge from './PlatformBadge'
import { count, formatMinutes } from '../lib/format'

export default function RecipeCard({ recipe, reactions, showAuthor = true, showPrivacy = false }) {
  const likes = count(recipe.likes) + (reactions?.likeDelta(recipe.id) ?? 0)
  const comments = count(recipe.comments)
  const cooks = count(recipe.cooks)
  const isLocal = String(recipe.id).startsWith('local-')
  const liked = reactions?.isLiked(recipe.id)
  const saved = reactions?.isSaved(recipe.id)

  return (
    <article className="group card relative flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-lift">
      <Link to={`/recipes/${recipe.id}`} className="absolute inset-0 z-[1]" aria-label={recipe.title} />
      <div className="relative">
        <RecipeImage recipe={recipe} className="aspect-[4/3]" sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <PlatformBadge platform={recipe.platform} />
          {reactions && !isLocal && (
            <button
              onClick={() => reactions.toggleSave(recipe.id)}
              className={clsx('relative z-[2] flex h-9 w-9 items-center justify-center rounded-full shadow-sm backdrop-blur transition',
                saved ? 'bg-brand-500 text-white' : 'bg-white/90 text-ink-700 hover:bg-white')}
              aria-label={saved ? 'Remove from saved' : 'Save recipe'}
              aria-pressed={saved}
            >
              <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
        {showPrivacy && !recipe.is_public && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-ink-900/80 px-2.5 py-1 text-[11px] font-semibold text-white">
            <Lock size={11} /> {isLocal ? 'On this device' : 'Private'}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <DifficultyBadge level={recipe.difficulty} />
          {recipe.total_time > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-500"><Clock size={13} />{formatMinutes(recipe.total_time)}</span>
          )}
        </div>
        <h3 className="text-lg font-semibold leading-snug text-ink-900 line-clamp-2 group-hover:text-brand-700">{recipe.title}</h3>
        {recipe.description && <p className="mt-1 text-sm leading-relaxed text-ink-500 line-clamp-2">{recipe.description}</p>}

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          {showAuthor && recipe.author ? (
            <Link to={`/u/${recipe.author.username}`} className="relative z-[2] flex min-w-0 items-center gap-2 text-sm font-medium text-ink-700 hover:text-ink-900">
              <Avatar profile={recipe.author} size={26} />
              <span className="truncate">{recipe.author.display_name || recipe.author.username}</span>
            </Link>
          ) : <span />}
          {!isLocal && (
            <div className="flex shrink-0 items-center gap-3 text-xs font-medium text-ink-500">
              <button
                onClick={() => reactions?.toggleLike(recipe.id)}
                className={clsx('relative z-[2] inline-flex items-center gap-1 rounded-full py-1 transition hover:text-brand-600', liked && 'text-brand-600')}
                aria-label={liked ? 'Unlike' : 'Like'}
                aria-pressed={liked}
              >
                <Heart size={15} fill={liked ? 'currentColor' : 'none'} className={liked ? 'animate-pop' : ''} />{likes}
              </button>
              <span className="inline-flex items-center gap-1"><MessageCircle size={15} />{comments}</span>
              {cooks > 0 && <span className="inline-flex items-center gap-1" title="People who cooked this"><Camera size={15} />{cooks}</span>}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
