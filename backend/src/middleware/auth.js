import crypto from 'crypto'
import { anonClient } from '../services/supabase.js'

/**
 * Attach req.user / req.accessToken when a valid Supabase JWT is sent.
 * Requests without a token continue as guests.
 */
export async function optionalAuth(req, res, next) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
  if (token && anonClient) {
    const { data, error } = await anonClient.auth.getUser(token)
    if (error || !data?.user) return res.status(401).json({ error: 'Your session has expired. Please log in again.', code: 'BAD_SESSION' })
    req.user = data.user
    req.accessToken = token
  }
  next()
}

const DEVICE_COOKIE = 'rr_device'

function readCookie(req, name) {
  return req.headers.cookie?.split(';').map(c => c.trim().split('='))
    .find(([k]) => k === name)?.[1]
}

/**
 * Give every guest a long-lived, httpOnly device id cookie and a salted IP
 * hash. Together they identify a guest for the extraction limit; clearing
 * the cookie alone does not reset it.
 */
export function guestIdentity(req, res, next) {
  let device = readCookie(req, DEVICE_COOKIE)
  if (!device || !/^[a-f0-9-]{36}$/.test(device)) {
    device = crypto.randomUUID()
    // Over HTTPS (production) the frontend and API live on different sites,
    // so the cookie must be SameSite=None; Secure to be sent at all. If a
    // browser blocks it anyway, the IP hash still enforces the limit.
    const crossSite = req.secure
    res.cookie(DEVICE_COOKIE, device, {
      httpOnly: true,
      secure: crossSite,
      sameSite: crossSite ? 'none' : 'lax',
      path: '/',
      maxAge: 1000 * 60 * 60 * 24 * 365,
    })
  }
  // req.ip honours X-Forwarded-For only from proxies listed in TRUST_PROXY,
  // so clients can't spoof their way past the limit with a fake header.
  const ip = (req.ip || req.socket.remoteAddress || '').replace(/^::ffff:/, '')
  req.guest = {
    device,
    ipHash: crypto.createHash('sha256').update(`${process.env.GUEST_LIMIT_SECRET}:${ip}`).digest('hex'),
  }
  next()
}
