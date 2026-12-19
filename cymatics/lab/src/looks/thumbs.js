// Thumbnails for the Look Lab: the figure on the plate now, in each look, from the GPU view (one
// per frame, after the sand has settled). Refreshed every so often, so the sidebar follows the
// figure; the old image stays until the new one is ready. One image is kept per look.
import { useEffect, useReducer } from 'react'
import { getLookView } from './view.js'

const REFRESH_MS = 20000
const latest = new Map() // look → its newest image (a data URL)
const madeAt = new Map() // look → the epoch it was made in
const pending = new Set() // look@epoch being made
const listeners = new Map() // look → Set of re-renders
const keyOf = (d) => JSON.stringify(Object.keys(d).filter((k) => k !== 'kind').sort().map((k) => [k, d[k]]))
const epochNow = () => Math.floor(Date.now() / REFRESH_MS)

export function useLookThumb(design) {
  const [, force] = useReducer((x) => x + 1, 0)
  const key = keyOf(design)
  const [epoch, tick] = useReducer(() => epochNow(), epochNow())
  useEffect(() => {
    const t = setInterval(tick, REFRESH_MS)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    let set = listeners.get(key)
    if (!set) listeners.set(key, (set = new Set()))
    set.add(force)
    const job = `${key}@${epoch}`
    if (madeAt.get(key) !== epoch && !pending.has(job)) {
      pending.add(job)
      getLookView()
        .thumb(design)
        .then((url) => {
          latest.set(key, url)
          madeAt.set(key, epoch)
          for (const f of listeners.get(key) || []) f()
        })
        .catch(() => {})
        .finally(() => pending.delete(job))
    }
    return () => set.delete(force)
  }, [key, epoch])
  return latest.get(key) ?? null
}
