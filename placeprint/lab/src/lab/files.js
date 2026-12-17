// The lab's files, through the dev server's routes (../../vite-lab-files.js).
//   ?scratch   every route uses scratch copies (.lab/scratch/), for tests
//   ?readonly  the lab writes nothing (for looking)
// (Every query parameter is kept when switching between sibling labs.)
const query = new URLSearchParams(location.search)
export const SCRATCH = query.has('scratch')
export const READONLY = query.has('readonly')
// A page that is one of several labs names it: <html data-lab="patterns"> → /__lab/patterns/…
const LAB = typeof document !== 'undefined' ? document.documentElement.dataset.lab || '' : ''
const base = LAB ? `/__lab/${LAB}` : '/__lab'
export const ROUTES = { state: `${base}/state`, saved: `${base}/saved`, inbox: `${base}/inbox` }

const api = (path) => (SCRATCH ? `${path}?scratch=1` : path)

export async function getJSON(path) {
  const r = await fetch(api(path), { cache: 'no-store' })
  if (!r.ok) throw new Error(`${path}: ${r.status}`)
  return r.json()
}

export async function post(path, body) {
  if (READONLY) return { ok: true }
  const r = await fetch(api(path), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`${path}: ${r.status}`)
  return r
}
