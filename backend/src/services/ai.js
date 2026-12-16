import OpenAI from 'openai'

/**
 * One OpenAI-compatible client for whichever provider is configured.
 *  - GROQ_API_KEY  → Groq (free tier, OpenAI-compatible, also hosts Whisper)
 *  - OPENAI_API_KEY → OpenAI
 * Groq wins when both are set because it is free.
 */
function resolveProvider() {
  if (process.env.GROQ_API_KEY?.trim()) {
    return {
      name: 'groq',
      client: new OpenAI({ apiKey: process.env.GROQ_API_KEY.trim(), baseURL: 'https://api.groq.com/openai/v1' }),
      // Groq retires models often; list current ones at console.groq.com/docs/models
      chatModel: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
      whisperModel: 'whisper-large-v3-turbo',
    }
  }
  if (process.env.OPENAI_API_KEY?.trim()) {
    return {
      name: 'openai',
      client: new OpenAI({ apiKey: process.env.OPENAI_API_KEY.trim() }),
      chatModel: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      whisperModel: 'whisper-1',
    }
  }
  return null
}

let cached
export function ai() {
  if (cached === undefined) cached = resolveProvider()
  if (!cached) {
    const err = new Error('Recipe extraction is not configured. Add GROQ_API_KEY (free) or OPENAI_API_KEY to backend/.env.')
    err.status = 503
    err.code = 'AI_NOT_CONFIGURED'
    throw err
  }
  return cached
}

export function aiConfigured() {
  return Boolean(process.env.GROQ_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim())
}
