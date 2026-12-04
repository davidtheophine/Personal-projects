// The Stamp Lab hosted as a static site (npm run build:host; Vercel): no studio server, so its
// routes come from a snapshot of David's collection baked into public/host/ (scripts/host-snapshot.mjs),
// and whatever a visitor changes or saves stays in their own browser (localStorage), never his files.
export const HOSTED = import.meta.env.VITE_HOSTED === '1'

const KEYS = { '/__studio/stamplab': 'stamp-lab:hosted:lab', '/__studio/stamps/saved': 'stamp-lab:hosted:saved' }
const FILES = { '/__studio/stamplab': 'stampLab.json', '/__studio/stamps/saved': 'savedStamps.json', '/__studio/art/picks': 'picks.json' }

/** A studio route's JSON, hosted: the visitor's own copy if they've changed it, else the snapshot. */
export async function hostedGet(path) {
  const key = KEYS[path]
  if (key) {
    try {
      const own = localStorage.getItem(key)
      if (own) return JSON.parse(own)
    } catch {}
  }
  if (FILES[path]) return fetch(`/host/data/${FILES[path]}`).then((r) => r.json())
  if (path === '/__studio/stamps/inbox') return { batches: [] }
  return {}
}

/** A write to a studio route, hosted: kept in the visitor's browser. */
export function hostedPost(path, body) {
  const key = KEYS[path]
  if (key) {
    try {
      localStorage.setItem(key, JSON.stringify(body))
    } catch {}
  }
  return Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
}

/** An artwork's image: 'sm', 'md' or the big one. */
export const artUrl = (id, size) => `/host/art/${id}${size === 'sm' ? '.sm' : size === 'md' ? '.md' : ''}.jpg`
