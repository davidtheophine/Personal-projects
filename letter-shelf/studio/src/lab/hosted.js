// The Stamp Lab hosted as a static site (npm run build:host; Vercel), for showing it: the Board's
// field with David's collection baked into public/host/ (scripts/host-snapshot.mjs). It's view
// only: visitors move round, change arrangements, open any stamp and play with its dials, and can
// download what they make, but nothing is kept (every visit starts from his snapshot), and nothing
// ever reaches his files.
export const HOSTED = import.meta.env.VITE_HOSTED === '1'

const FILES = { '/__studio/stamplab': 'stampLab.json', '/__studio/stamps/saved': 'savedStamps.json', '/__studio/art/picks': 'picks.json' }

/** A studio route's JSON, hosted: always the snapshot. */
export async function hostedGet(path) {
  if (FILES[path]) return fetch(`/host/data/${FILES[path]}`).then((r) => r.json())
  if (path === '/__studio/stamps/inbox') return { batches: [] }
  return {}
}

/** A write to a studio route, hosted: nothing is kept. */
export function hostedPost() {
  return Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
}

/** An artwork's image: 'sm', 'md' or the big one. */
export const artUrl = (id, size) => `/host/art/${id}${size === 'sm' ? '.sm' : size === 'md' ? '.md' : ''}.jpg`

/** A canvas, downloaded as a PNG called `name`. */
export function downloadCanvas(canvas, name) {
  const slug = String(name || 'stamp')
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase()
    .slice(0, 80)
  canvas.toBlob((blob) => {
    if (!blob) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${slug || 'stamp'}.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }, 'image/png')
}
