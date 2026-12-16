import { useState } from 'react'
import { Check, Minus, Plus, ShoppingBasket } from 'lucide-react'
import clsx from 'clsx'
import { ingredientLabel } from '../lib/format'
import { useShoppingList } from '../hooks/useShoppingList'
import { useToast } from '../context/ToastContext'

export default function IngredientChecklist({ recipe }) {
  const baseServings = recipe.servings || 2
  const [servings, setServings] = useState(baseServings)
  const [checked, setChecked] = useState({})
  const shopping = useShoppingList()
  const toast = useToast()
  const factor = servings / baseServings
  const ingredients = recipe.ingredients ?? []
  const have = Object.values(checked).filter(Boolean).length

  function addMissing() {
    const missing = ingredients
      .map((ing, i) => ({ ing, i }))
      .filter(({ i }) => !checked[i])
      .map(({ ing }) => { const l = ingredientLabel(ing, factor); return { name: l.name, qty: l.toTaste ? '' : l.qty } })
    const added = shopping.addMany(recipe, missing)
    toast(added ? `Added ${added} item${added === 1 ? '' : 's'} to your shopping list` : 'Already on your shopping list')
  }

  return (
    <section aria-labelledby="ingredients-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="ingredients-title" className="text-2xl font-semibold">Ingredients</h2>
          <p className="mt-1 text-sm text-ink-500">Tick what you already have.</p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-ink-200 bg-white p-1" aria-label="Servings">
          <button onClick={() => setServings(s => Math.max(1, s - 1))} className="btn-icon h-8 w-8" aria-label="Fewer servings"><Minus size={15} /></button>
          <span className="min-w-[88px] text-center text-sm font-semibold tabular-nums">{servings} serving{servings === 1 ? '' : 's'}</span>
          <button onClick={() => setServings(s => Math.min(24, s + 1))} className="btn-icon h-8 w-8" aria-label="More servings"><Plus size={15} /></button>
        </div>
      </div>

      <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-200/70 bg-white">
        {ingredients.map((ing, i) => {
          const l = ingredientLabel(ing, factor)
          return (
            <li key={i}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-3 transition hover:bg-ink-50/60">
                <input type="checkbox" className="peer sr-only" checked={Boolean(checked[i])} onChange={() => setChecked(c => ({ ...c, [i]: !c[i] }))} />
                <span className={clsx('flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400',
                  checked[i] ? 'border-herb-500 bg-herb-500 text-white' : 'border-ink-300 bg-white')}>
                  {checked[i] && <Check size={13} strokeWidth={3} />}
                </span>
                <span className={clsx('flex-1 text-[15px] leading-snug transition', checked[i] && 'text-ink-400 line-through')}>
                  {l.qty && <span className="font-semibold text-ink-900">{l.qty} </span>}
                  <span className={checked[i] ? '' : 'text-ink-700'}>{l.name}</span>
                  {l.note && <span className="text-ink-400"> · {l.note}</span>}
                </span>
              </label>
            </li>
          )
        })}
      </ul>

      <button onClick={addMissing} className="btn-secondary mt-4 w-full">
        <ShoppingBasket size={17} />
        {have ? `Add the ${ingredients.length - have} I'm missing to shopping list` : 'Add all to shopping list'}
      </button>
    </section>
  )
}
