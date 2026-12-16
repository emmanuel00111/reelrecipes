import { anonClient } from './supabase.js'

export const GUEST_LIMIT = 3

/**
 * Read (or record) a guest's extraction usage. The count lives in the
 * private schema and is only reachable through a SECURITY DEFINER function
 * that checks GUEST_LIMIT_SECRET, so the browser cannot tamper with it.
 */
export async function guestUsage({ device, ipHash }, record = false) {
  if (!anonClient || !process.env.GUEST_LIMIT_SECRET) {
    const err = new Error('Guest limit is not configured on the server (SUPABASE_* / GUEST_LIMIT_SECRET).')
    err.status = 503
    throw err
  }
  const { data, error } = await anonClient.rpc('guest_extraction_status', {
    p_secret: process.env.GUEST_LIMIT_SECRET,
    p_device: device,
    p_ip: ipHash,
    p_record: record,
  })
  if (error) throw Object.assign(new Error('Could not check guest usage'), { status: 500, cause: error })
  return data // { limit, used, remaining }
}
