// The lab's files, through the dev server's routes (../../vite-lab-files.js).
//   ?scratch   every route uses scratch copies (.lab/scratch/), for tests
//   ?readonly  the lab writes nothing (for looking)
const query = new URLSearchParams(location.search)
export const SCRATCH = query.has('scratch')
export const READONLY = query.has('readonly')
export const ROUTES = { state: '/__lab/state', saved: '/__lab/saved', inbox: '/__lab/inbox' }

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
