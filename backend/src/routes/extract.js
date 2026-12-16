import { Router } from 'express'
import multer from 'multer'
import crypto from 'crypto'
import fs from 'fs'
import { getTranscript, getVideoMeta, transcribeFile, detectPlatform } from '../services/transcript.js'
import { extractRecipe } from '../services/extractor.js'
import { findRecipeImages } from '../services/images.js'
import { guestUsage } from '../services/guest.js'
import { clientForUser } from '../services/supabase.js'
import { optionalAuth, guestIdentity } from '../middleware/auth.js'

export const extractRouter = Router()
const upload = multer({ dest: 'tmp/uploads/', limits: { fileSize: 25 * 1024 * 1024 } })

extractRouter.use(optionalAuth, guestIdentity)

/** GET /api/extract/usage — how many free extractions a guest has left. */
extractRouter.get('/usage', async (req, res, next) => {
  if (req.user) return res.json({ guest: false })
  try {
    res.json({ guest: true, ...(await guestUsage(req.guest)) })
  } catch (err) { next(err) }
})

// One extraction at a time per guest device, so parallel requests can't
// slip past the limit check before the first one is recorded.
const inFlight = new Set()

async function gate(req, res) {
  if (req.user) return true
  if (inFlight.has(req.guest.device)) {
    res.status(429).json({ error: 'An extraction is already running. Hang tight!', code: 'BUSY' })
    return false
  }
  const usage = await guestUsage(req.guest)
  if (usage.remaining <= 0) {
    res.status(403).json({
      error: `You've used all ${usage.limit} free extractions. Create a free account to keep going.`,
      code: 'GUEST_LIMIT',
      usage,
    })
    return false
  }
  inFlight.add(req.guest.device)
  return true
}

function toRow(recipe, sourceUrl, images) {
  return {
    source_url: sourceUrl,
    platform: detectPlatform(sourceUrl),
    thumbnail: images.image_source === 'video' ? images.image_url : null,
    title: recipe.title,
    description: recipe.description || null,
    cuisine: recipe.cuisine,
    difficulty: recipe.difficulty,
    prep_time: recipe.prepTime,
    cook_time: recipe.cookTime,
    total_time: recipe.totalTime,
    servings: recipe.servings,
    tags: recipe.tags,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
    notes: recipe.notes,
    ...images,
  }
}

async function finish(req, res, row) {
  if (req.user) {
    const { data, error } = await clientForUser(req.accessToken)
      .from('recipes')
      .insert({ ...row, user_id: req.user.id, is_public: false })
      .select()
      .single()
    if (error) throw Object.assign(new Error('Recipe extracted but could not be saved.'), { cause: error })
    return res.json({ recipe: data })
  }

  // Guests: count the extraction server-side, hand the recipe back unsaved.
  // The client keeps it locally and imports it when the guest signs up.
  const usage = await guestUsage(req.guest, true)
  res.json({
    recipe: { ...row, id: `local-${crypto.randomUUID()}`, user_id: null, is_public: false, created_at: new Date().toISOString() },
    usage,
  })
}

/** POST /api/extract  { url, hint? } */
extractRouter.post('/', async (req, res, next) => {
  const url = String(req.body?.url ?? '').trim()
  const hint = String(req.body?.hint ?? '').slice(0, 4000)
  if (!/^https?:\/\/\S+$/i.test(url)) return res.status(400).json({ error: 'Please paste a full video link (starting with https://).' })

  let gated = false
  try {
    if (!(gated = await gate(req, res))) return
    const meta = await getVideoMeta(url)
    const transcript = await getTranscript(url, hint)
    const recipe = await extractRecipe(url, transcript === hint ? '' : transcript, hint, meta)
    const images = await findRecipeImages({ title: recipe.title, ingredients: recipe.ingredients, sourceUrl: url, meta })
    await finish(req, res, toRow(recipe, url, images))
  } catch (err) {
    next(err)
  } finally {
    if (gated && !req.user) inFlight.delete(req.guest.device)
  }
})

/** POST /api/extract/upload  multipart: file, hint? */
extractRouter.post('/upload', upload.single('file'), async (req, res, next) => {
  const filePath = req.file?.path
  if (!filePath) return res.status(400).json({ error: 'Choose a video or audio file to upload.' })
  const hint = String(req.body?.hint ?? '').slice(0, 4000)

  let gated = false
  try {
    if (!(gated = await gate(req, res))) return
    const transcript = await transcribeFile(filePath)
    const label = `[uploaded: ${req.file.originalname}]`
    const recipe = await extractRecipe(label, transcript, hint)
    const images = await findRecipeImages({ title: recipe.title, ingredients: recipe.ingredients })
    await finish(req, res, { ...toRow(recipe, label, images), platform: 'upload' })
  } catch (err) {
    next(err)
  } finally {
    if (gated && !req.user) inFlight.delete(req.guest.device)
    fs.unlink(filePath, () => {})
  }
})
