// All reads/writes that go straight to Supabase. Row Level Security on the
// tables decides what each user can see and change.
import { supabase } from './supabase'

const AUTHOR = 'author:profiles!recipes_author_profile_fkey(id, username, display_name, avatar_url, cooking_level)'
export const CARD = `id, title, description, image_url, image_fallback, image_source, image_credit, difficulty,
  total_time, servings, cuisine, tags, platform, is_public, created_at, user_id, ${AUTHOR},
  likes(count), comments(count), cooks(count)`
const PERSON = 'id, username, display_name, avatar_url, cooking_level'

function unwrap({ data, error }) {
  if (error) throw error
  return data
}

// ── Feed ───────────────────────────────────────────────────────
export async function fetchDiscover({ limit = 24 } = {}) {
  return unwrap(await supabase.from('recipes').select(CARD)
    .eq('is_public', true).order('created_at', { ascending: false }).limit(limit))
}

export async function fetchFollowingFeed(userId, { limit = 24 } = {}) {
  const ids = unwrap(await supabase.from('follows').select('following_id').eq('follower_id', userId))
    .map(r => r.following_id)
  if (!ids.length) return []
  return unwrap(await supabase.from('recipes').select(CARD)
    .eq('is_public', true).in('user_id', ids).order('created_at', { ascending: false }).limit(limit))
}

export async function fetchRecentCooks({ limit = 12, userId, recipeId } = {}) {
  let q = supabase.from('cooks')
    .select(`id, photo_url, caption, created_at, user_id, recipe_id, user:profiles(${PERSON}), recipe:recipes(id, title)`)
    .order('created_at', { ascending: false }).limit(limit)
  if (userId) q = q.eq('user_id', userId)
  if (recipeId) q = q.eq('recipe_id', recipeId)
  return unwrap(await q)
}

/** Which of these recipes has the user liked / saved? → { liked:Set, saved:Set } */
export async function fetchMyReactions(userId, recipeIds) {
  if (!userId || !recipeIds.length) return { liked: new Set(), saved: new Set() }
  const [likes, saves] = await Promise.all([
    supabase.from('likes').select('recipe_id').eq('user_id', userId).in('recipe_id', recipeIds),
    supabase.from('saves').select('recipe_id').eq('user_id', userId).in('recipe_id', recipeIds),
  ])
  return {
    liked: new Set(unwrap(likes).map(r => r.recipe_id)),
    saved: new Set(unwrap(saves).map(r => r.recipe_id)),
  }
}

// ── Recipes ────────────────────────────────────────────────────
export async function fetchRecipe(id) {
  const data = unwrap(await supabase.from('recipes')
    .select(`*, ${AUTHOR}, likes(count), comments(count), cooks(count)`).eq('id', id).maybeSingle())
  return data
}

export async function fetchMyRecipes(userId) {
  return unwrap(await supabase.from('recipes').select(CARD)
    .eq('user_id', userId).order('created_at', { ascending: false }))
}

export async function fetchSaved(userId) {
  const rows = unwrap(await supabase.from('saves')
    .select(`created_at, recipe:recipes(${CARD})`).eq('user_id', userId).order('created_at', { ascending: false }))
  return rows.map(r => r.recipe).filter(Boolean)
}

export async function setRecipePublic(id, isPublic) {
  return unwrap(await supabase.from('recipes').update({ is_public: isPublic }).eq('id', id).select('id, is_public').single())
}

export async function deleteRecipe(id) {
  unwrap(await supabase.from('recipes').delete().eq('id', id))
}

/** Guest recipes extracted before signing up are imported into the new account. */
export async function importGuestRecipes(userId, recipes) {
  if (!recipes.length) return []
  const rows = recipes.map(({ id: _id, created_at: _c, user_id: _u, author: _a, ...r }) => ({ ...r, user_id: userId, is_public: false }))
  return unwrap(await supabase.from('recipes').insert(rows).select('id'))
}

// ── Reactions ──────────────────────────────────────────────────
export async function setLike(userId, recipeId, on) {
  const t = supabase.from('likes')
  unwrap(on
    ? await t.upsert({ user_id: userId, recipe_id: recipeId }, { ignoreDuplicates: true })
    : await t.delete().match({ user_id: userId, recipe_id: recipeId }))
}

export async function setSave(userId, recipeId, on) {
  const t = supabase.from('saves')
  unwrap(on
    ? await t.upsert({ user_id: userId, recipe_id: recipeId }, { ignoreDuplicates: true })
    : await t.delete().match({ user_id: userId, recipe_id: recipeId }))
}

// ── Comments ───────────────────────────────────────────────────
export async function fetchComments(recipeId) {
  return unwrap(await supabase.from('comments')
    .select(`id, body, created_at, user_id, user:profiles(${PERSON})`)
    .eq('recipe_id', recipeId).order('created_at', { ascending: true }))
}

export async function addComment(userId, recipeId, body) {
  return unwrap(await supabase.from('comments')
    .insert({ user_id: userId, recipe_id: recipeId, body: body.trim() })
    .select(`id, body, created_at, user_id, user:profiles(${PERSON})`).single())
}

export async function deleteComment(id) {
  unwrap(await supabase.from('comments').delete().eq('id', id))
}

// ── "I cooked this" ────────────────────────────────────────────
async function compressImage(file, maxSide = 1600) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85))
}

export async function createCook(userId, recipeId, file, caption) {
  const blob = await compressImage(file)
  const path = `${userId}/${crypto.randomUUID()}.jpg`
  unwrap(await supabase.storage.from('cook-photos').upload(path, blob, { contentType: 'image/jpeg' }))
  const { data: { publicUrl } } = supabase.storage.from('cook-photos').getPublicUrl(path)
  return unwrap(await supabase.from('cooks')
    .insert({ user_id: userId, recipe_id: recipeId, photo_url: publicUrl, caption: caption?.trim() || null })
    .select(`id, photo_url, caption, created_at, user_id, recipe_id, user:profiles(${PERSON}), recipe:recipes(id, title)`).single())
}

export async function deleteCook(cook) {
  const marker = '/cook-photos/'
  const idx = cook.photo_url.indexOf(marker)
  if (idx !== -1) await supabase.storage.from('cook-photos').remove([cook.photo_url.slice(idx + marker.length)])
  unwrap(await supabase.from('cooks').delete().eq('id', cook.id))
}

// ── Profiles & follows ─────────────────────────────────────────
export async function fetchProfileByUsername(username) {
  return unwrap(await supabase.from('profiles').select('*').eq('username', username).maybeSingle())
}

export async function fetchProfileStats(profileId, viewerId) {
  const head = { count: 'exact', head: true }
  const [followers, following, recipes, cooked, mine] = await Promise.all([
    supabase.from('follows').select('*', head).eq('following_id', profileId),
    supabase.from('follows').select('*', head).eq('follower_id', profileId),
    supabase.from('recipes').select('*', head).eq('user_id', profileId).eq('is_public', true),
    supabase.from('cooks').select('*', head).eq('user_id', profileId),
    viewerId && viewerId !== profileId
      ? supabase.from('follows').select('*', head).match({ follower_id: viewerId, following_id: profileId })
      : Promise.resolve({ count: 0 }),
  ])
  return {
    followers: followers.count ?? 0,
    following: following.count ?? 0,
    recipes: recipes.count ?? 0,
    cooked: cooked.count ?? 0,
    isFollowing: (mine.count ?? 0) > 0,
  }
}

export async function fetchPublicRecipesBy(userId) {
  return unwrap(await supabase.from('recipes').select(CARD)
    .eq('user_id', userId).eq('is_public', true).order('created_at', { ascending: false }))
}

export async function setFollow(followerId, followingId, on) {
  const t = supabase.from('follows')
  unwrap(on
    ? await t.upsert({ follower_id: followerId, following_id: followingId }, { ignoreDuplicates: true })
    : await t.delete().match({ follower_id: followerId, following_id: followingId }))
}

export async function fetchSuggestedCooks(viewerId, limit = 4) {
  const following = viewerId
    ? unwrap(await supabase.from('follows').select('following_id').eq('follower_id', viewerId)).map(r => r.following_id)
    : []
  const exclude = [viewerId, ...following].filter(Boolean)
  let q = supabase.from('profiles').select(`${PERSON}, bio, recipes!recipes_author_profile_fkey(count)`).limit(20)
  if (exclude.length) q = q.not('id', 'in', `(${exclude.join(',')})`)
  const rows = unwrap(await q)
  return rows
    .map(p => ({ ...p, recipeCount: p.recipes?.[0]?.count ?? 0 }))
    .filter(p => p.recipeCount > 0)
    .sort((a, b) => b.recipeCount - a.recipeCount)
    .slice(0, limit)
}

export async function updateProfile(id, fields) {
  return unwrap(await supabase.from('profiles').update(fields).eq('id', id).select('*').single())
}

export async function usernameTaken(username) {
  const { count } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('username', username)
  return (count ?? 0) > 0
}
