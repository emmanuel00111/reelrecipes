import { supabase } from './supabase'

const API = import.meta.env.VITE_API_URL || '/api'

export class ApiError extends Error {
  constructor(message, { status, code, usage } = {}) {
    super(message)
    this.status = status
    this.code = code
    this.usage = usage
  }
}

async function authHeader() {
  const { data } = (await supabase?.auth.getSession()) ?? {}
  const token = data?.session?.access_token
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function request(path, init = {}) {
  let res
  try {
    res = await fetch(`${API}${path}`, {
      credentials: 'include',
      ...init,
      headers: { ...(init.headers ?? {}), ...(await authHeader()) },
    })
  } catch (err) {
    // A network failure or a CORS rejection; the browser hides which one.
    console.error(`[api] request to ${API}${path} failed`, err)
    throw new ApiError("We couldn't reach the recipe server. Check your connection and try again in a moment.", { status: 0 })
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(body.error || 'Something went wrong.', { status: res.status, code: body.code, usage: body.usage })
  return body
}

export const getGuestUsage = () => request('/extract/usage')

export const extractFromUrl = (url, hint = '') =>
  request('/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, hint }),
  })

export function extractFromFile(file, hint = '') {
  const form = new FormData()
  form.append('file', file)
  form.append('hint', hint)
  return request('/extract/upload', { method: 'POST', body: form })
}
