import { ai } from './ai.js'

const SYSTEM = `You are a precise recipe extraction assistant for a cooking app aimed at beginner cooks.
Given a cooking video URL plus whatever transcript, caption or title is available, produce one complete, cookable recipe.
Write steps a nervous first-time cook can follow: one action per step, plain language, explain doneness cues ("until golden, about 3 minutes").
Respond with a single JSON object only.`

const SHAPE = `{
  "title": string,                 // the dish name, Title Case, no emojis
  "description": string,           // one appetising sentence, max 160 chars
  "cuisine": string,               // e.g. "Italian"
  "difficulty": "easy" | "medium" | "hard",
  "prepTime": integer,             // minutes
  "cookTime": integer,             // minutes
  "totalTime": integer,            // minutes
  "servings": integer,
  "tags": string[],                // lowercase, e.g. "vegetarian", "30-min", "one-pan"
  "ingredients": [{ "amount": string, "unit": string, "name": string }],
  "steps": [{ "text": string, "time": integer | null }],  // time = minutes of waiting/cooking in that step
  "notes": string                  // one concrete tip, ideally from the creator
}`

/**
 * Extract a structured recipe from a video URL + transcript.
 * @returns {Promise<object>} normalised recipe
 */
export async function extractRecipe(url, transcript = '', hint = '', meta = {}) {
  const { client, chatModel } = ai()
  const context = [
    meta.title && `Video title / caption: ${meta.title}`,
    meta.author && `Creator: ${meta.author}`,
    transcript && `Transcript:\n${transcript.slice(0, 24000)}`,
    hint && `Extra context from the user:\n${hint}`,
  ].filter(Boolean).join('\n\n')

  // With nothing but a URL the model would invent a plausible recipe and pass
  // it off as the video's. Ask for the caption instead (TikTok's oEmbed no
  // longer returns a title or caption, so this is common there).
  if (!context) {
    throw Object.assign(
      new Error("We can't read this video's caption. Paste it below (tap the caption in the app, then copy) and try again."),
      { status: 422, code: 'NEEDS_CAPTION' },
    )
  }

  const user = `Video URL: ${url}

${context}

Base the recipe only on the context above. If amounts or times are not stated, use sensible beginner-friendly values.

Return JSON exactly in this shape:
${SHAPE}`

  const completion = await client.chat.completions.create({
    model: chatModel,
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: user },
    ],
  })

  const text = completion.choices?.[0]?.message?.content?.trim()
  if (!text) throw new Error('The AI did not return a recipe. Try adding the caption as a hint.')

  let raw
  try { raw = JSON.parse(text) } catch { throw new Error('The AI returned malformed recipe data. Please try again.') }
  return normaliseRecipe(raw)
}

const int = (v, fallback = null) => {
  const n = Number.parseInt(v, 10)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

export function normaliseRecipe(r = {}) {
  const ingredients = (Array.isArray(r.ingredients) ? r.ingredients : [])
    .map(i => typeof i === 'string'
      ? { amount: '', unit: '', name: i }
      : { amount: String(i.amount ?? '').trim(), unit: String(i.unit ?? '').trim(), name: String(i.name ?? '').trim() })
    .filter(i => i.name)

  const steps = (Array.isArray(r.steps) ? r.steps : [])
    .map(s => typeof s === 'string' ? { text: s, time: null } : { text: String(s.text ?? '').trim(), time: int(s.time) || null })
    .filter(s => s.text)

  if (!r.title || ingredients.length === 0 || steps.length === 0) {
    const err = new Error("Couldn't find a recipe in that video. Try pasting the caption or description as a hint.")
    err.status = 422
    throw err
  }

  const prepTime = int(r.prepTime)
  const cookTime = int(r.cookTime)
  const difficulty = ['easy', 'medium', 'hard'].includes(String(r.difficulty).toLowerCase())
    ? String(r.difficulty).toLowerCase()
    : (steps.length <= 6 ? 'easy' : steps.length <= 10 ? 'medium' : 'hard')

  return {
    title: String(r.title).trim().slice(0, 120),
    description: String(r.description ?? '').trim().slice(0, 200),
    cuisine: String(r.cuisine ?? '').trim() || null,
    difficulty,
    prepTime,
    cookTime,
    totalTime: int(r.totalTime) ?? ((prepTime ?? 0) + (cookTime ?? 0) || null),
    servings: int(r.servings),
    tags: (Array.isArray(r.tags) ? r.tags : []).map(t => String(t).toLowerCase().trim()).filter(Boolean).slice(0, 8),
    ingredients,
    steps,
    notes: String(r.notes ?? '').trim() || null,
  }
}
