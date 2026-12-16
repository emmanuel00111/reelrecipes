import { createClient } from '@supabase/supabase-js'

const URL = process.env.SUPABASE_URL
const ANON = process.env.SUPABASE_ANON_KEY

if (!URL || !ANON) {
  console.warn('⚠  SUPABASE_URL / SUPABASE_ANON_KEY are missing in backend/.env — auth and saving are disabled.')
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } }

/** Anonymous client. The API never holds a service-role key. */
export const anonClient = URL && ANON ? createClient(URL, ANON, opts) : null

/** Client that acts as the signed-in user, so Row Level Security applies. */
export function clientForUser(accessToken) {
  return createClient(URL, ANON, {
    ...opts,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  })
}
