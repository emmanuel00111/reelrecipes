import { useState, useEffect, useRef } from 'react'

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    ;[0, 0.35, 0.7].forEach(t => {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination)
      g.gain.setValueAtTime(0.2, ctx.currentTime + t)
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3)
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3)
    })
  } catch { /* audio not available */ }
}

/** Countdown based on wall-clock time so it stays accurate in background tabs. */
export function useTimer(minutes) {
  const [endsAt, setEndsAt] = useState(null)
  const [now, setNow] = useState(Date.now())
  const [done, setDone] = useState(false)
  const ref = useRef()

  useEffect(() => {
    if (!endsAt) return
    ref.current = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(ref.current)
  }, [endsAt])

  const remaining = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : null

  useEffect(() => {
    if (endsAt && remaining === 0) {
      setEndsAt(null); setDone(true); beep()
      navigator.vibrate?.([200, 100, 200])
    }
  }, [remaining, endsAt])

  const start = () => { setDone(false); setNow(Date.now()); setEndsAt(Date.now() + minutes * 60_000) }
  const stop = () => { setEndsAt(null); setDone(false) }

  const display = remaining === null ? null
    : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`

  return { running: Boolean(endsAt), remaining, display, start, stop, done }
}
