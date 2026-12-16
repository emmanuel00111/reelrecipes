import { Pause, Timer, Check, RotateCcw } from 'lucide-react'
import clsx from 'clsx'
import { useTimer } from '../hooks/useTimer'

export default function StepTimer({ minutes, size = 'sm' }) {
  const { running, display, done, start, stop } = useTimer(minutes)
  const big = size === 'lg'

  return (
    <button
      type="button"
      onClick={e => { e.stopPropagation(); running ? stop() : start() }}
      className={clsx(
        'inline-flex items-center gap-2 rounded-full font-semibold tabular-nums ring-1 ring-inset transition',
        big ? 'px-5 py-2.5 text-base' : 'px-3 py-1 text-xs',
        done ? 'bg-herb-50 text-herb-700 ring-herb-200'
          : running ? 'bg-amber-50 text-amber-800 ring-amber-300'
            : 'bg-white text-ink-600 ring-ink-200 hover:ring-ink-300',
      )}
      aria-label={running ? 'Stop timer' : `Start ${minutes} minute timer`}
    >
      {done ? <><Check size={big ? 18 : 14} /> Done! <RotateCcw size={big ? 16 : 12} className="opacity-60" /></>
        : running ? <><Pause size={big ? 18 : 14} /> {display}</>
          : <><Timer size={big ? 18 : 14} /> {minutes} min timer</>}
    </button>
  )
}
