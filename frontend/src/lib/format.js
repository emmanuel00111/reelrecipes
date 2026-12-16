export function formatMinutes(min) {
  if (!min && min !== 0) return null
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} hr ${m} min` : `${h} hr`
}

export function timeAgo(date) {
  const s = Math.max(1, Math.round((Date.now() - new Date(date).getTime()) / 1000))
  const steps = [[60, 's'], [60, 'm'], [24, 'h'], [7, 'd'], [4.35, 'w'], [12, 'mo'], [Infinity, 'y']]
  let v = s
  for (const [div, unit] of steps) {
    if (v < div) return unit === 's' ? 'just now' : `${Math.floor(v)}${unit} ago`
    v /= div
  }
  return ''
}

export const count = (rel) => (Array.isArray(rel) ? rel[0]?.count ?? 0 : rel ?? 0)

export function compactNumber(n) {
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}

// ── Ingredient scaling ─────────────────────────────────────────
const UNICODE = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }

function parseAmount(raw = '') {
  const s = String(raw).trim().replace(/[½¼¾⅓⅔⅛]/g, c => ` ${UNICODE[c]}`)
  if (!s) return null
  // "1 1/2", "1/2", "1.5", "2-3" (use the first number of a range)
  const parts = s.split(/[\s-]+/).filter(Boolean)
  let total = 0
  for (const p of parts) {
    if (/^\d+\/\d+$/.test(p)) { const [a, b] = p.split('/').map(Number); total += a / b }
    else if (/^\d*\.?\d+$/.test(p)) total += Number(p)
    else return null
    if (s.includes('-')) break
  }
  return total || null
}

function prettyNumber(n) {
  const whole = Math.floor(n)
  const frac = n - whole
  const fracs = [[0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']]
  if (n >= 10) return String(Math.round(n))
  const near = fracs.find(([v]) => Math.abs(frac - v) < 0.04)
  if (frac < 0.04) return String(whole)
  if (frac > 0.96) return String(whole + 1)
  if (near) return `${whole || ''}${near[1]}`
  return String(Math.round(n * 10) / 10)
}

export function scaleAmount(amount, factor) {
  if (factor === 1) return amount
  const n = parseAmount(amount)
  return n ? prettyNumber(n * factor) : amount
}

// "Units" that read as a note after the name ("salt · to taste"), not a quantity.
const NOTE_UNITS = new Set(['to taste', 'as needed', 'as required', 'optional', 'to serve', 'for serving', 'for garnish', 'to garnish'])

export function ingredientLabel(ing, factor = 1) {
  // The model puts phrases like "as needed" in either field, so check both.
  const unit = String(ing.unit ?? '').trim()
  const rawAmount = String(ing.amount ?? '').trim()
  const unitNote = NOTE_UNITS.has(unit.toLowerCase())
  const amountNote = NOTE_UNITS.has(rawAmount.toLowerCase())
  const note = unitNote ? unit.toLowerCase() : amountNote ? rawAmount.toLowerCase() : ''
  const amount = amountNote ? '' : scaleAmount(ing.amount, factor)
  const qty = [amount, unitNote ? '' : unit].filter(Boolean).join(' ')
  return { qty, name: ing.name, note, toTaste: Boolean(note) }
}

export const DIFFICULTY = {
  easy: { label: 'Easy', hint: 'Great first recipe', className: 'bg-herb-50 text-herb-700 ring-herb-200' },
  medium: { label: 'Medium', hint: 'A few techniques', className: 'bg-amber-50 text-amber-700 ring-amber-200' },
  hard: { label: 'Challenging', hint: 'Take your time', className: 'bg-brand-50 text-brand-700 ring-brand-200' },
}
