import { useCallback, useEffect, useRef, useState } from 'react'

/** Run an async loader when deps change. Returns { data, error, loading, reload, setData }. */
export function useAsync(fn, deps) {
  const [state, setState] = useState({ data: undefined, error: null, loading: true })
  const run = useRef(0)

  const load = useCallback(() => {
    const id = ++run.current
    setState(s => ({ ...s, loading: true, error: null }))
    Promise.resolve()
      .then(fn)
      .then(data => id === run.current && setState({ data, error: null, loading: false }))
      .catch(error => id === run.current && setState({ data: undefined, error, loading: false }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(load, [load])

  const setData = useCallback(updater => setState(s => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), [])
  return { ...state, reload: load, setData }
}
