// Verifies the server-side guest limit end to end against a running API:
//   1. a fresh guest (new device cookie, unique fake IP) has 3 extractions
//   2. after 3 recorded extractions the API refuses with 403 GUEST_LIMIT
//   3. clearing the cookie doesn't help (the IP hash still counts)
//   4. a bogus secret can't read or write usage
//
//   node backend/scripts/test-guest-limit.mjs   (API on http://localhost:3001)
//
// The fake IP is sent via X-Forwarded-For, which the API only trusts from
// loopback (TRUST_PROXY), i.e. from this script running on the same machine.

import path from 'path'
import crypto from 'crypto'
import assert from 'assert/strict'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env') })
const API = process.env.API_URL || 'http://localhost:3001/api'
const { guestUsage } = await import('../src/services/guest.js')
const { anonClient } = await import('../src/services/supabase.js')

const fakeIp = `203.0.113.${crypto.randomInt(1, 254)}` // TEST-NET-3, never a real client
const headers = { 'X-Forwarded-For': fakeIp }

async function call(p, init = {}, cookie) {
  const res = await fetch(`${API}${p}`, { ...init, headers: { ...headers, ...(init.headers ?? {}), ...(cookie ? { Cookie: cookie } : {}) } })
  return { status: res.status, body: await res.json(), cookie: res.headers.get('set-cookie')?.split(';')[0] }
}

// 1. Fresh guest
const first = await call('/extract/usage')
assert.equal(first.body.remaining, 3, 'fresh guest should have 3 free extractions')
const cookie = first.cookie
const device = cookie.split('=')[1]
console.log('✓ fresh guest has 3 free extractions')

// 2. Record three extractions the same way the API does after a success
const ipHash = crypto.createHash('sha256').update(`${process.env.GUEST_LIMIT_SECRET}:${fakeIp}`).digest('hex')
for (let i = 0; i < 3; i++) await guestUsage({ device, ipHash }, true)
const after = await call('/extract/usage', {}, cookie)
assert.equal(after.body.remaining, 0)
const blocked = await call('/extract', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ url: 'https://www.youtube.com/watch?v=_T6jkRvhlkk' }),
}, cookie)
assert.equal(blocked.status, 403)
assert.equal(blocked.body.code, 'GUEST_LIMIT')
console.log('✓ 4th extraction refused with 403 GUEST_LIMIT')

// 3. New cookie, same IP → still blocked
const noCookie = await call('/extract/usage')
assert.equal(noCookie.body.remaining, 0, 'clearing cookies must not reset the limit')
console.log('✓ clearing the device cookie does not reset the limit')

// 4. Wrong secret is rejected by the database function
const { error } = await anonClient.rpc('guest_extraction_status', { p_secret: 'nope', p_device: device, p_ip: ipHash, p_record: true })
assert.ok(error, 'bogus secret must be rejected')
console.log('✓ database refuses usage calls without the server secret')

console.log('\nAll guest-limit checks passed.')
