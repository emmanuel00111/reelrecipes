import { createContext, useCallback, useContext, useState } from 'react'
import { CircleAlert, Check, X } from 'lucide-react'
import clsx from 'clsx'

const ToastContext = createContext(() => {})

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback(id => setToasts(t => t.filter(x => x.id !== id)), [])
  const toast = useCallback((message, { tone = 'success', action, duration = 3500 } = {}) => {
    const id = crypto.randomUUID()
    setToasts(t => [...t.slice(-2), { id, message, tone, action }])
    setTimeout(() => dismiss(id), duration)
  }, [dismiss])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className="pointer-events-auto flex w-full max-w-sm animate-fade-up items-center gap-3 rounded-2xl bg-ink-900 px-4 py-3 text-sm text-white shadow-lift">
            <span className={clsx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', t.tone === 'error' ? 'bg-brand-500' : 'bg-herb-500')}>
              {t.tone === 'error' ? <CircleAlert size={14} /> : <Check size={14} />}
            </span>
            <span className="flex-1">{t.message}</span>
            {t.action && (
              <button className="font-semibold text-brand-300 hover:text-brand-200" onClick={() => { t.action.onClick(); dismiss(t.id) }}>
                {t.action.label}
              </button>
            )}
            <button onClick={() => dismiss(t.id)} className="text-ink-400 hover:text-white" aria-label="Dismiss"><X size={16} /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
