// Every change can be undone (⌘Z) and redone (⇧⌘Z): the asset in the middle, its suggestions and
// what's saved. Changes less than 400 ms apart coalesce, so a slider's drag is one change.
import { useCallback, useRef, useState } from 'react'

export function useHistory(initial) {
  const [doc, setDoc] = useState(initial)
  const now = useRef(doc)
  now.current = doc
  const past = useRef([])
  const future = useRef([])
  const last = useRef(0)
  const [counts, setCounts] = useState({ undo: 0, redo: 0 })

  // fn: doc → doc. coalesce: false for a discrete step (a click), true for a drag or typing
  const commit = useCallback((fn, coalesce = true) => {
    const t = Date.now()
    if (!coalesce || t - last.current > 400) {
      past.current.push(now.current)
      if (past.current.length > 300) past.current.shift()
      future.current = []
    }
    last.current = coalesce ? t : 0
    setCounts({ undo: past.current.length, redo: 0 })
    setDoc((d) => fn(d))
  }, [])

  const undo = useCallback(() => {
    const prev = past.current.pop()
    if (!prev) return false
    future.current.push(now.current)
    last.current = 0
    setCounts({ undo: past.current.length, redo: future.current.length })
    setDoc(prev)
    return true
  }, [])

  const redo = useCallback(() => {
    const next = future.current.pop()
    if (!next) return false
    past.current.push(now.current)
    last.current = 0
    setCounts({ undo: past.current.length, redo: future.current.length })
    setDoc(next)
    return true
  }, [])

  // a fresh start (on load): no history behind it
  const reset = useCallback((d) => {
    past.current = []
    future.current = []
    last.current = 0
    setCounts({ undo: 0, redo: 0 })
    setDoc(d)
  }, [])

  return [doc, { commit, undo, redo, reset, counts, now }]
}
