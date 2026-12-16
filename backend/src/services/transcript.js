import { YoutubeTranscript } from 'youtube-transcript/dist/youtube-transcript.esm.js'
import fs from 'fs'
import { ai } from './ai.js'

export function detectPlatform(url = '') {
  if (/youtube\.com|youtu\.be/i.test(url)) return 'youtube'
  if (/tiktok\.com/i.test(url)) return 'tiktok'
  if (/instagram\.com/i.test(url)) return 'instagram'
  return 'upload'
}

export function youtubeId(url = '') {
  return url.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/)?.[1] ?? null
}

async function fetchJson(url, ms = 6000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(ms) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

/**
 * Public oEmbed metadata (no API key): title/caption, creator and thumbnail.
 * Instagram's oEmbed needs a Meta app token, so it is skipped.
 */
export async function getVideoMeta(url) {
  const platform = detectPlatform(url)
  try {
    if (platform === 'youtube') {
      const d = await fetchJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`)
      return { title: d.title, author: d.author_name, thumbnail: d.thumbnail_url }
    }
    if (platform === 'tiktok') {
      const d = await fetchJson(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`)
      return { title: d.title, author: d.author_name, thumbnail: d.thumbnail_url }
    }
  } catch { /* metadata is best effort */ }
  return {}
}

export async function getYouTubeTranscript(url) {
  const id = youtubeId(url)
  if (!id) throw new Error('Invalid YouTube URL — could not find the video ID')
  const segments = await YoutubeTranscript.fetchTranscript(id)
  return segments.map(s => s.text).join(' ')
}

/** Transcribe an uploaded video/audio file with Whisper (Groq or OpenAI). */
export async function transcribeFile(filePath) {
  const { client, whisperModel } = ai()
  return client.audio.transcriptions.create({
    file: fs.createReadStream(filePath),
    model: whisperModel,
    response_format: 'text',
  })
}

/** Best available transcript for a URL. Falls back to the user's hint. */
export async function getTranscript(url, hint = '') {
  if (detectPlatform(url) === 'youtube') {
    return getYouTubeTranscript(url).catch(() => hint)
  }
  // TikTok / Instagram have no public transcript API; the oEmbed caption
  // (see getVideoMeta) plus the user's hint is what the extractor gets.
  return hint
}
