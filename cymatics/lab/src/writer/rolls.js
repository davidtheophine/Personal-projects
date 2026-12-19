// The Writer's saved rolls, through the dev server (vite-lab-files.js, /__lab/writer/rolls). They're
// David's: a recording and the paper it printed. ?scratch keeps a test's rolls apart; ?readonly
// writes nothing.
//
//   listRolls()                   [entry…], newest first
//   addRoll(entry)                first in the index
//   updateRoll(id, patch)         merged into its entry (the clips)
//   putRollFile(id, file, blob)   f0000.png… (pictures), figure.png (the label's), audio.<ext>
//                                 (older rolls have m0000.png…, masks)
//   rollFileUrl(id, file)
//   deleteRoll(id)                its folder goes to the trash
//
// entry: { id, name, recordedAt, duration, frames, frameT (s a frame: a picture each frame of the
//          strand), framePx, figure: 'figure.png', clear, look, source: 'file' | 'mic',
//          audio: 'audio.<ext>', pattern, clips: [k…] }
//   (older: frameS and cuts, a picture a figure; groove.js layersFor reads both)
import { READONLY, SCRATCH } from '../lab/files.js'

const BASE = '/__lab/writer/rolls'
const q = SCRATCH ? '?scratch=1' : ''

export const rollFileUrl = (id, file) => `${BASE}/${id}/${file}${q}`
export const frameFile = (k) => `f${String(k).padStart(4, '0')}.png`

export async function listRolls() {
  const r = await fetch(`${BASE}${q}`, { cache: 'no-store' })
  if (!r.ok) throw new Error(`rolls: ${r.status}`)
  return (await r.json()).items ?? []
}

async function post(body) {
  if (READONLY) return
  const r = await fetch(`${BASE}${q}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`rolls: ${r.status} ${await r.text()}`)
}

export const addRoll = (entry) => post({ add: entry })
export const updateRoll = (id, patch) => post({ update: { ...patch, id } })
export const restoreRoll = (entry) => post({ restore: entry })

export async function putRollFile(id, file, blob) {
  if (READONLY) return
  const r = await fetch(rollFileUrl(id, file), { method: 'PUT', body: blob })
  if (!r.ok) throw new Error(`${file}: ${r.status}`)
}

export async function deleteRoll(id) {
  if (READONLY) return
  const r = await fetch(`${BASE}/${id}${q}`, { method: 'DELETE' })
  if (!r.ok) throw new Error(`delete: ${r.status}`)
}
