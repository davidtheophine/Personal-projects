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
export const ROUTES = { state: `${base}/state`, saved: `${base}/saved`, inbox: `${base}/inbox`, photos: `${base}/photos` }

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

// --- photographs (the Pattern Rig's Photograph, the Gallery): David's, like what's saved ----------

/** A photograph's image, to show or download: id from the index, file e.g. 'salt.png'. */
export const photoUrl = (id, file) => api(`${ROUTES.photos}/${id}/${file}`)

/** The photographs, newest first: { items: [{ id, name, takenAt, w, h, design }] }. */
export const getPhotos = () => getJSON(ROUTES.photos)

export async function putPhoto(id, file, blob, type = 'image/png') {
  if (READONLY) return
  const r = await fetch(photoUrl(id, file), { method: 'PUT', headers: { 'Content-Type': type }, body: blob })
  if (!r.ok) throw new Error(`${file}: ${r.status}`)
}

export async function addPhoto(entry) {
  if (READONLY) return
  await post(ROUTES.photos, { add: entry })
}

/** Undo a delete: its images come back from the trash and its entry goes back in its place. */
export async function restorePhoto(entry) {
  if (READONLY) return
  await post(ROUTES.photos, { restore: entry })
}

/** Out of the Gallery (the server moves its images to .lab/…/photo-trash/, so nothing is lost). */
export async function deletePhoto(id) {
  if (READONLY) return
  const r = await fetch(api(`${ROUTES.photos}/${id}`), { method: 'DELETE' })
  if (!r.ok) throw new Error(`delete: ${r.status}`)
}
