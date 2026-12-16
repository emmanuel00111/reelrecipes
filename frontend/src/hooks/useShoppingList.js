import { useCallback, useSyncExternalStore } from 'react'

// A simple shopping list kept in this browser, grouped by recipe.
// Item: { id, name, qty, recipeId, recipeTitle, done }
const KEY = 'rr_shopping_list_v1'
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

export function useShoppingList() {
  const items = useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb) }, read)

  const addMany = useCallback((recipe, entries) => {
    const existing = read()
    const fresh = entries
      .filter(e => !existing.some(i => i.recipeId === recipe.id && i.name === e.name))
      .map(e => ({ id: crypto.randomUUID(), name: e.name, qty: e.qty, recipeId: recipe.id, recipeTitle: recipe.title, done: false }))
    write([...existing, ...fresh])
    return fresh.length
  }, [])

  const toggle = useCallback(id => write(read().map(i => (i.id === id ? { ...i, done: !i.done } : i))), [])
  const remove = useCallback(id => write(read().filter(i => i.id !== id)), [])
  const clearDone = useCallback(() => write(read().filter(i => !i.done)), [])
  const clearAll = useCallback(() => write([]), [])

  return { items, addMany, toggle, remove, clearDone, clearAll }
}
