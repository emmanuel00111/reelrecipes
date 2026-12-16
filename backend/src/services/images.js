import { detectPlatform, youtubeId } from './transcript.js'

/**
 * Find real food photography for a recipe, with no API key required:
 *   1. the source video's own thumbnail (YouTube / TikTok)
 *   2. Pexels stock photo search by dish name (only if PEXELS_API_KEY is set)
 *   3. TheMealDB dish photo matched by name, then by main ingredient
 *
 * Returns { image_url, image_fallback, image_source, image_credit }.
 * image_fallback is a dish photo the UI swaps in if the primary URL breaks
 * (TikTok thumbnail URLs are signed and expire).
 */
export async function findRecipeImages({ title = '', ingredients = [], sourceUrl = '', meta = {} }) {
  const stock = await findDishPhoto(title, ingredients)
  const video = await videoThumbnail(sourceUrl, meta)

  if (video) {
    return {
      image_url: video.url,
      image_fallback: stock?.url ?? null,
      image_source: 'video',
      image_credit: video.credit,
    }
  }
  if (stock) {
    return { image_url: stock.url, image_fallback: null, image_source: stock.source, image_credit: stock.credit }
  }
  return { image_url: null, image_fallback: null, image_source: null, image_credit: null }
}

async function head(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(4000) })
    return res.ok
  } catch { return false }
}

async function videoThumbnail(url, meta) {
  const platform = detectPlatform(url)
  if (platform === 'youtube') {
    const id = youtubeId(url)
    if (!id) return null
    // maxres exists for most HD uploads; hq always exists.
    const maxres = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`
    return { url: (await head(maxres)) ? maxres : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, credit: meta.author ? `Video by ${meta.author}` : 'From the source video' }
  }
  if (platform === 'tiktok' && meta.thumbnail) {
    return { url: meta.thumbnail, credit: meta.author ? `Video by ${meta.author}` : 'From the source video' }
  }
  return null
}

const STOPWORDS = new Set(['easy', 'best', 'quick', 'simple', 'homemade', 'the', 'and', 'with', 'my', 'recipe', 'minute', 'min', 'style', 'perfect', 'classic', 'ultimate', 'crispy', 'creamy', 'spicy'])

function keywords(title) {
  return title.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/)
    .filter(w => w.length > 2 && !STOPWORDS.has(w))
}

async function mealdb(path) {
  try {
    const res = await fetch(`https://www.themealdb.com/api/json/v1/1/${path}`, { signal: AbortSignal.timeout(5000) })
    if (!res.ok) return null
    const data = await res.json()
    return data.meals?.length ? data.meals : null
  } catch { return null }
}

// Whole-word matches only, so "cake" doesn't match "Pancakes". A multi-word
// title must match at least two words: one shared word like "honey" or
// "bites" is how "Honey Garlic Salmon Bites" ended up with a doughnut photo.
function pickBest(meals, words) {
  const score = m => words.filter(w => new RegExp(`\\b${w}s?\\b`, 'i').test(m.strMeal)).length
  const best = [...meals].sort((a, b) => score(b) - score(a))[0]
  return score(best) >= Math.min(2, words.length) ? best : null
}

export async function findDishPhoto(title, ingredients = []) {
  if (process.env.PEXELS_API_KEY) {
    try {
      const res = await fetch(
        `https://api.pexels.com/v1/search?per_page=1&orientation=landscape&query=${encodeURIComponent(`${title} food`)}`,
        { headers: { Authorization: process.env.PEXELS_API_KEY }, signal: AbortSignal.timeout(5000) })
      const photo = (await res.json()).photos?.[0]
      if (photo) return { url: photo.src.large, source: 'pexels', credit: `Photo by ${photo.photographer} on Pexels` }
    } catch { /* fall through */ }
  }

  const words = keywords(title)
  const credit = 'Photo via TheMealDB'
  const asResult = m => m && { url: m.strMealThumb, source: 'themealdb', credit }

  // Whole title, then progressively shorter phrases, then single keywords.
  const phrases = [title, ...words.map((_, i) => words.slice(i).join(' ')), ...words.slice().reverse()]
  for (const q of [...new Set(phrases)].filter(Boolean).slice(0, 6)) {
    const meals = await mealdb(`search.php?s=${encodeURIComponent(q)}`)
    const best = meals && pickBest(meals, words)
    if (best) return asResult(best)
  }

  // Main ingredient: the first-listed ingredient is usually the star (salmon,
  // chicken), so try title words that are also ingredients first, in
  // ingredient order, before flavour words like "honey" or "garlic".
  const ingWords = ingredients.slice(0, 4).map(i => keywords(i.name ?? '')[0]).filter(Boolean)
  const stem = w => w.replace(/s$/, '')
  const inTitle = ingWords.filter(w => words.some(t => stem(t) === stem(w)))
  const candidates = [...inTitle, ...ingWords, ...words]
  for (const ing of [...new Set(candidates)].slice(0, 5)) {
    const meals = await mealdb(`filter.php?i=${encodeURIComponent(ing.replace(/s$/, ''))}`)
    if (meals) return asResult(meals[0])
  }
  return null
}
