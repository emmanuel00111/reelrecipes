import { Link } from 'react-router-dom'
import { Compass, Lightbulb } from 'lucide-react'
import ExtractPanel from '../components/ExtractPanel'
import { EmptyState } from '../components/ui'

export function NewRecipe() {
  return (
    <div className="container-page max-w-3xl py-10 md:py-16">
      <p className="eyebrow">New recipe</p>
      <h1 className="mt-1 text-4xl font-semibold">Turn a video into a recipe</h1>
      <p className="mt-3 text-lg text-ink-600">Paste a link to any cooking video. We'll write down the ingredients, split the method into simple steps and find a photo of the dish.</p>
      <div className="mt-8"><ExtractPanel autoFocus /></div>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {[
          ['YouTube works best', 'Videos with captions give the most accurate recipes.'],
          ['For TikTok and Reels', 'Paste the caption as a hint. Creators often list the ingredients there.'],
          ['Your recipes start private', 'Share one to the community when you’re happy with it.'],
          ['Uploading a clip?', 'Audio is transcribed automatically, up to 25 MB.'],
        ].map(([t, b]) => (
          <div key={t} className="flex gap-3 rounded-2xl bg-white p-4 ring-1 ring-ink-200/70">
            <Lightbulb size={18} className="mt-0.5 shrink-0 text-amber-500" />
            <div><p className="text-sm font-semibold">{t}</p><p className="mt-0.5 text-sm text-ink-500">{b}</p></div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function NotFound() {
  return (
    <div className="container-page py-20">
      <EmptyState icon={Compass} title="This page wandered off" action={<Link to="/" className="btn-dark">Back to the feed</Link>}>
        The link might be broken, or the page may have moved.
      </EmptyState>
    </div>
  )
}
