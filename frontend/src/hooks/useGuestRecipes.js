import { useCallback, useSyncExternalStore } from 'react'

// Recipes a guest extracted before signing up. They live in this browser
// only and are imported into the account on first sign-in. The 3-recipe
// limit itself is enforced by the API, not here.
const KEY = 'rr_guest_recipes_v2'
const listeners = new Set()
let cache

function read() {
  if (cache === undefined) {
    try { cache = JSON.parse(localStorage.getItem(KEY)) || [] } catch { cache = [] }
  }
  return cache
}

function write(next) {
  cache = next
  localStorage.setItem(KEY, JSON.stringify(next))
  listeners.forEach(l => l())
}

export function takeGuestRecipes() {
  const all = read()
  if (all.length) write([])
  return all
}

export function getGuestRecipe(id) {
  return read().find(r => r.id === id) ?? null
}

export function useGuestRecipes() {
  const recipes = useSyncExternalStore(
    cb => { listeners.add(cb); return () => listeners.delete(cb) },
    read,
  )
  const add = useCallback(r => write([r, ...read()]), [])
  const remove = useCallback(id => write(read().filter(r => r.id !== id)), [])
  return { recipes, add, remove }
}
