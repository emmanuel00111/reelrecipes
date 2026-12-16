// Seeds demo data: cooks, real recipes + photos from TheMealDB,
// and social activity (follows, likes, comments, "I cooked this" posts).
//
//   node backend/scripts/seed.mjs --users-sql   → writes supabase/seed-users.sql (run it in the SQL editor)
//   npm run seed --workspace=backend            → inserts the content through the API
//
// Demo accounts all
// share the password in SEED_PASSWORD below. They are throwaway test accounts.

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const SEED_PASSWORD = 'reelrecipes-demo'
const here = path.dirname(fileURLToPath(import.meta.url))

const COOKS = [
  { key: 'maya', username: 'maya_cooks', display_name: 'Maya Patel', level: 'confident', bio: 'Weeknight dinners in 30 minutes or less. Teaching my roommates to cook one recipe at a time.' },
  { key: 'leo', username: 'leo_in_the_kitchen', display_name: 'Leo Martins', level: 'home cook', bio: 'Pasta obsessive. Learning to cook from videos since 2024.' },
  { key: 'sam', username: 'sam_first_pan', display_name: 'Sam Okafor', level: 'beginner', bio: 'Just moved out. Burnt my first three omelettes, now we are thriving.' },
  { key: 'ana', username: 'ana_bakes', display_name: 'Ana Kowalski', level: 'home cook', bio: 'Pancakes on Sundays, curry on Wednesdays.' },
  { key: 'jun', username: 'jun_stirfry', display_name: 'Jun Tanaka', level: 'confident', bio: 'Wok hei or bust. Happy to answer beginner questions in the comments.' },
  { key: 'demo', username: 'demo_cook', display_name: 'Demo Cook', level: 'beginner', bio: 'The demo account. Log in as me to try the app.' },
]

// [TheMealDB id, author key, minutes prep, minutes cook, tags]
const RECIPES = [
  [52982, 'leo', 10, 15, ['pasta', '30-min', 'weeknight']],
  [52963, 'maya', 10, 25, ['vegetarian', 'one-pan', 'brunch']],
  [52854, 'ana', 10, 15, ['breakfast', 'budget', 'kid-friendly']],
  [53366, 'jun', 15, 10, ['stir-fry', '30-min', 'high-protein']],
  [52870, 'maya', 10, 20, ['vegetarian', 'budget', 'weeknight']],
  [52945, 'jun', 20, 10, ['spicy', 'stir-fry', 'takeout-fakeout']],
  [52955, 'sam', 5, 10, ['vegetarian', 'soup', '15-min']],
  [52835, 'leo', 5, 15, ['pasta', 'vegetarian', 'comfort']],
  [52773, 'maya', 10, 15, ['seafood', '30-min', 'high-protein']],
  [52867, 'ana', 15, 40, ['vegetarian', 'meal-prep', 'freezer-friendly']],
  [52771, 'leo', 5, 20, ['vegan', 'pasta', 'spicy']],
  [52814, 'jun', 15, 25, ['curry', 'weeknight']],
  [52855, 'ana', 5, 10, ['breakfast', '3-ingredients', 'gluten-free']],
  [52772, 'sam', 15, 45, ['casserole', 'meal-prep']],
]

const FOLLOWS = [
  ['demo', 'maya'], ['demo', 'leo'], ['demo', 'jun'],
  ['sam', 'maya'], ['sam', 'jun'], ['sam', 'leo'], ['sam', 'ana'],
  ['leo', 'maya'], ['ana', 'maya'], ['ana', 'leo'], ['jun', 'maya'], ['maya', 'jun'], ['maya', 'ana'],
]

const COMMENTS = [
  [52982, 'sam', 'First time making carbonara and it didn’t scramble! Taking the pan off the heat was the trick.'],
  [52982, 'maya', 'Pro tip: save a mug of pasta water before you drain. Saves the sauce every time.'],
  [52982, 'leo', '@sam_first_pan yes!! The residual heat is all you need. Proud of you.'],
  [52963, 'ana', 'Made this for brunch with friends, everyone asked for the recipe. Extra feta on top 🙌'],
  [52963, 'sam', 'How do you know when the eggs are done? Mine were a bit runny.'],
  [52963, 'maya', '@sam_first_pan whites fully set, yolks still jiggle when you shake the pan. Lid on helps!'],
  [53366, 'demo', 'Is flank steak the only option? My store only had sirloin.'],
  [53366, 'jun', 'Sirloin works great, just slice it thin against the grain. Freeze it for 20 min first to make slicing easier.'],
  [52854, 'sam', 'These are idiot-proof. I am the idiot. They worked.'],
  [52867, 'maya', 'Doubled it and froze half. Tastes even better on day two.'],
  [52814, 'ana', 'Didn’t have lemongrass, used lime zest instead, still really good.'],
  [52771, 'jun', 'Simple and spicy. Love that this is vegan by default.'],
  [52955, 'leo', 'Fifteen minutes, five ingredients. Perfect sick-day soup.'],
]

const LIKES = {
  52982: ['sam', 'maya', 'ana', 'jun', 'demo'],
  52963: ['leo', 'ana', 'sam', 'jun'],
  53366: ['maya', 'sam', 'demo'],
  52854: ['sam', 'leo', 'maya', 'demo'],
  52870: ['ana', 'sam'],
  52945: ['maya', 'leo', 'sam'],
  52955: ['leo', 'ana'],
  52835: ['sam', 'ana', 'jun'],
  52773: ['jun', 'leo'],
  52867: ['maya', 'sam', 'jun'],
  52771: ['jun', 'ana'],
  52814: ['ana', 'maya', 'leo', 'sam'],
  52855: ['maya'],
  52772: ['leo'],
}

const SAVES = [['demo', 52963], ['demo', 52814], ['sam', 52982], ['sam', 53366], ['sam', 52867]]

// [recipe, cook, caption]. Photos reuse the dish's own photo for the demo.
const COOK_POSTS = [
  [52982, 'sam', 'My first ever carbonara! Silky, not scrambled. Thanks @leo_in_the_kitchen'],
  [52963, 'ana', 'Sunday brunch sorted. Added chickpeas to make it go further.'],
  [52854, 'sam', 'Pancake Tuesday on a Thursday. Stack of six, zero burnt.'],
  [53366, 'maya', 'Faster than ordering takeout and honestly better.'],
  [52814, 'leo', 'Went a little heavy on the chilli but no regrets.'],
  [52867, 'demo', 'Meal prep for the week done in one pot.'],
]

const q = v => v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const recipeUuid = id => `00000000-0000-4000-9000-${String(id).padStart(12, '0')}`

async function meal(id) {
  const res = await fetch(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${id}`)
  const m = (await res.json()).meals?.[0]
  if (!m) throw new Error(`TheMealDB meal ${id} not found`)
  return m
}

const UNIT = /^(g|kg|mg|ml|l|litres?|tsp|tbsp|tbs|tbls|tblsp|tablespoons?|teaspoons?|cups?|lbs?|pounds?|oz|cloves?|cans?|tins?|packets?|large|medium|small|leaves|pinch|handful|bunch|slices?|to taste)$/i
const FIX = { spinkling: 'sprinkling', handfull: 'handful' }

function splitMeasure(measure = '', name = '') {
  const raw = measure.trim()
  if (/^(as required|to taste|to serve)$/i.test(raw)) return { amount: '', unit: 'to taste', name }
  const m = raw.match(/^([\d\s./½¼¾⅓⅔-]+)\s*(.*)$/)
  let amount = m ? m[1].trim() : ''
  let unit = (m ? m[2] : raw).trim()
  unit = FIX[unit.toLowerCase()] ?? unit
  if (unit && !UNIT.test(unit)) {
    // "Chopped", "finely sliced", "Juice of 1" → describe the ingredient instead
    return { amount, unit: '', name: `${name}, ${unit.toLowerCase()}` }
  }
  return { amount, unit: unit.toLowerCase(), name }
}

function steps(instructions) {
  const paragraphs = instructions
    .replace(/\r/g, '')
    .split(/\n+/)
    .map(s => s.replace(/^\s*(step\s*\d+[:.)]?|\d+[.)])\s*/i, '').trim())
    .filter(s => s.length > 3 && !/^step\s*\d+$/i.test(s))

  const out = []
  let prefix = ''
  for (const p of paragraphs) {
    if (p.endsWith(':') && p.length < 60) { prefix = `${p} `; continue }
    // Beginners do better with one action per step: pack sentences into
    // steps of at most ~170 characters.
    let chunk = ''
    for (const sentence of p.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
      if (chunk && (chunk + ' ' + sentence).length > 170) { out.push(prefix + chunk); prefix = ''; chunk = sentence }
      else chunk = chunk ? `${chunk} ${sentence}` : sentence
    }
    if (chunk) { out.push(prefix + chunk); prefix = '' }
  }
  return out
    .map(text => {
      const mins = text.match(/(\d+)\s*(?:-\s*\d+\s*)?(?:min|minute)/i)?.[1]
      const hrs = text.match(/(\d+)\s*(?:hour|hr)/i)?.[1]
      return { text, time: mins ? Number(mins) : hrs ? Number(hrs) * 60 : null }
    })
}

function difficulty(nSteps, nIngredients) {
  const score = nSteps + nIngredients / 2
  return score <= 12 ? 'easy' : score <= 18 ? 'medium' : 'hard'
}

const DESCRIPTIONS = {
  52982: 'Silky Roman pasta with crispy pancetta, egg and pecorino. No cream needed.',
  52963: 'Eggs gently poached in a spiced tomato and pepper sauce. One pan, big flavour.',
  52854: 'Fluffy, foolproof pancakes from store-cupboard basics.',
  53366: 'Tender beef and crisp broccoli in a glossy garlic-soy sauce, faster than takeout.',
  52870: 'Smoky, crunchy chickpea fajitas that are cheap, quick and meat-free.',
  52945: 'Sweet, sour and gently numbing. The Sichuan classic, made at home.',
  52955: 'Silky ribbons of egg in a light, gingery broth. Ready in 15 minutes.',
  52835: 'Rich, buttery parmesan sauce clinging to every strand of fettuccine.',
  52773: 'Sticky honey-teriyaki glazed salmon that cooks in under 15 minutes.',
  52867: 'A hearty, smoky bean chilli that freezes beautifully.',
  52771: 'Garlicky, fiery tomato penne. Proof that simple is best.',
  52814: 'Fragrant, creamy coconut curry with chicken and green beans.',
  52855: 'Just banana, eggs and a pinch of baking powder. Naturally gluten-free.',
  52772: 'Teriyaki chicken and veg baked under a blanket of rice. Great for meal prep.',
}

const TITLES = { 52835: 'Fettuccine Alfredo' }

const now = Date.now()
const ago = h => new Date(now - h * 3600_000).toISOString()

const keyId = Object.fromEntries(COOKS.map((c, i) => [c.key, uuid(i + 1)]))
const emailOf = key => `${key}@demo.reelrecipes.app`

/** Step 1: SQL for the demo accounts (auth.users can only be written with SQL). */
function writeUsersSql() {
  const lines = [
    '-- Generated by backend/scripts/seed.mjs. Run in the Supabase SQL editor, then `npm run seed`.',
    `-- Demo accounts: <name>@demo.reelrecipes.app / password "${SEED_PASSWORD}" (throwaway test accounts)`,
    'begin;',
  ]
  for (const [i, c] of COOKS.entries()) {
    const id = keyId[c.key]
    const email = emailOf(c.key)
    const meta = JSON.stringify({ username: c.username, display_name: c.display_name, cooking_level: c.level })
    lines.push(`insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', '${id}', 'authenticated', 'authenticated', ${q(email)},
  extensions.crypt(${q(SEED_PASSWORD)}, extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', ${q(meta)}, ${q(ago(24 * (60 - i * 7)))}, now(), '', '', '', '')
on conflict (id) do nothing;`)
    lines.push(`insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values ('${id}', '${id}', '${id}', ${q(JSON.stringify({ sub: id, email, email_verified: true }))}, 'email', now(), now(), now())
on conflict do nothing;`)
  }
  lines.push('commit;')
  fs.writeFileSync(outUsers, lines.join('\n') + '\n')
  console.log(`Wrote ${outUsers}`)
}

/** Step 2: content, inserted through the public API as each demo cook (RLS applies). */
async function seedContent() {
  const { createClient } = await import('@supabase/supabase-js')
  const dotenv = await import('dotenv')
  dotenv.config({ path: path.resolve(here, '../.env') })
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error('Set SUPABASE_URL and SUPABASE_ANON_KEY in backend/.env')

  const clients = {}
  for (const c of COOKS) {
    const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } })
    const { error } = await sb.auth.signInWithPassword({ email: emailOf(c.key), password: SEED_PASSWORD })
    if (error) throw new Error(`Sign-in failed for ${c.key}: ${error.message}. Did you run supabase/seed-users.sql?`)
    clients[c.key] = sb
  }
  const check = (label, { error }) => { if (error) throw new Error(`${label}: ${error.message}`) }

  for (const c of COOKS) {
    check(`profile ${c.key}`, await clients[c.key].from('profiles')
      .update({ username: c.username, display_name: c.display_name, bio: c.bio, cooking_level: c.level })
      .eq('id', keyId[c.key]))
  }

  const meals = {}
  for (const [n, [mealId, author, prep, cook, tags]] of RECIPES.entries()) {
    const m = meals[mealId] = await meal(mealId)
    const ingredients = []
    for (let k = 1; k <= 20; k++) {
      const name = m[`strIngredient${k}`]?.trim()
      if (name) ingredients.push(splitMeasure(m[`strMeasure${k}`] ?? '', name.toLowerCase()))
    }
    const st = steps(m.strInstructions)
    check(`recipe ${mealId}`, await clients[author].from('recipes').upsert({
      id: recipeUuid(mealId),
      user_id: keyId[author],
      source_url: m.strYoutube || m.strSource,
      platform: m.strYoutube ? 'youtube' : 'upload',
      title: TITLES[mealId] ?? m.strMeal,
      description: DESCRIPTIONS[mealId],
      cuisine: m.strArea,
      difficulty: difficulty(st.length, ingredients.length),
      tags,
      prep_time: prep, cook_time: cook, total_time: prep + cook,
      servings: 2 + (n % 3) * 2,
      ingredients, steps: st,
      image_url: m.strMealThumb, image_source: 'themealdb', image_credit: 'Photo via TheMealDB',
      is_public: true,
      created_at: ago(6 + n * 9),
    }))
  }

  for (const [a, b] of FOLLOWS) {
    check('follow', await clients[a].from('follows').upsert({ follower_id: keyId[a], following_id: keyId[b] }, { ignoreDuplicates: true }))
  }
  for (const [mealId, who] of Object.entries(LIKES)) {
    for (const k of who) check('like', await clients[k].from('likes').upsert({ user_id: keyId[k], recipe_id: recipeUuid(mealId) }, { ignoreDuplicates: true }))
  }
  for (const [k, mealId] of SAVES) {
    check('save', await clients[k].from('saves').upsert({ user_id: keyId[k], recipe_id: recipeUuid(mealId) }, { ignoreDuplicates: true }))
  }
  for (const [n, [mealId, k, body]] of COMMENTS.entries()) {
    check('comment', await clients[k].from('comments').upsert(
      { id: uuid(1000 + n), recipe_id: recipeUuid(mealId), user_id: keyId[k], body, created_at: ago(8 - n * 0.3) },
      { ignoreDuplicates: true }))
  }
  for (const [n, [mealId, k, caption]] of COOK_POSTS.entries()) {
    const m = meals[mealId] ?? await meal(mealId)
    check('cook', await clients[k].from('cooks').upsert(
      { id: uuid(2000 + n), recipe_id: recipeUuid(mealId), user_id: keyId[k], photo_url: m.strMealThumb, caption, created_at: ago(2 + n * 7) },
      { ignoreDuplicates: true }))
  }
  console.log(`Seeded ${COOKS.length} cooks, ${RECIPES.length} recipes, ${COMMENTS.length} comments, ${COOK_POSTS.length} cook posts.`)
}

const outUsers = path.resolve(here, '../../supabase/seed-users.sql')
const run = process.argv.includes('--users-sql') ? writeUsersSql : seedContent
Promise.resolve(run()).catch(e => { console.error(e.message ?? e); process.exit(1) })
