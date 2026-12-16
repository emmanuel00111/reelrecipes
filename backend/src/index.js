import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import OpenAI from 'openai'
import { extractRouter } from './routes/extract.js'
import { aiConfigured } from './services/ai.js'

const app = express()

// Which reverse proxies may set X-Forwarded-For (e.g. "loopback", "1" behind one hosting proxy).
// Env vars are strings, but Express reads a string as a list of proxy IPs:
// "1" must become the number 1 (trust one hop) or no proxy is trusted and
// every visitor shares the proxy's IP (and one guest allowance).
function trustProxySetting(raw = 'loopback') {
  const v = raw.trim()
  if (/^\d+$/.test(v)) return Number(v)
  if (v === 'true' || v === 'false') return v === 'true'
  return v
}
app.set('trust proxy', trustProxySetting(process.env.TRUST_PROXY))
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }))
app.use(express.json({ limit: '100kb' }))

app.use('/api/extract', extractRouter)

// TEMPORARY: echoes the caller's own forwarding headers so we can count
// Render's proxy hops for TRUST_PROXY. Remove once configured.
app.get('/api/debug/ip', (req, res) => res.json({
  ip: req.ip,
  socket: req.socket.remoteAddress,
  xForwardedFor: req.get('x-forwarded-for') ?? null,
  cfConnectingIp: req.get('cf-connecting-ip') ?? null,
  trueClientIp: req.get('true-client-ip') ?? null,
  xRealIp: req.get('x-real-ip') ?? null,
}))

app.get('/api/health', (_, res) => res.json({
  ok: true,
  ai: aiConfigured() ? (process.env.GROQ_API_KEY ? 'groq' : 'openai') : 'not configured',
  supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY),
}))

app.get('/', (_, res) => res.json({
  name: 'ReelRecipes API',
  version: '1.0.0',
  endpoints: {
    health: 'GET  /api/health',
    usage: 'GET  /api/extract/usage',
    extract: 'POST /api/extract',
    upload: 'POST /api/extract/upload',
  },
}))

app.use((_, res) => res.status(404).json({ error: 'Not found' }))

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  // Errors from the AI provider carry the provider's own status (401 bad key,
  // 404 retired model, 429 rate limit). Log the detail, show the user a plain message.
  if (err instanceof OpenAI.APIError) {
    console.error(`[${req.method} ${req.path}] AI provider ${err.status}:`, err.message)
    const busy = err.status === 429
    return res.status(busy ? 429 : 502).json({
      error: busy
        ? 'Our recipe writer is busy right now. Please try again in a minute.'
        : 'Our recipe writer is unavailable right now. Please try again shortly.',
      code: busy ? 'AI_RATE_LIMITED' : 'AI_UNAVAILABLE',
    })
  }
  const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : 500)
  if (status >= 500) console.error(`[${req.method} ${req.path}]`, err.cause ?? err)
  const message = err.code === 'LIMIT_FILE_SIZE'
    ? 'That file is over 25 MB. Try a shorter clip.'
    : status >= 500 && !err.status ? 'Something went wrong on our side. Please try again.' : err.message
  res.status(status).json({ error: message, code: err.code })
})

const PORT = process.env.PORT || 3001
app.listen(PORT, () => console.log(`✅  ReelRecipes API → http://localhost:${PORT}`))
