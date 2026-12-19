// Minimal OBJ reader for ZBrush exports: positions, per-corner UVs, polygon
// faces. Keeps the original vertex order (three's OBJLoader does not), which
// the pipeline relies on for landmarks and region masks.
import { readFileSync } from 'node:fs'

export function readObj(path) {
  const text = readFileSync(path, 'utf8')
  const pos = []
  const uv = []
  const faceStart = [0] // faces stored flat: [v, vt, v, vt, ...], ragged via faceStart
  const corners = []
  let i = 0
  const n = text.length
  while (i < n) {
    let j = text.indexOf('\n', i)
    if (j < 0) j = n
    const c0 = text.charCodeAt(i)
    const c1 = text.charCodeAt(i + 1)
    if (c0 === 118 /* v */ && c1 === 32) {
      const p = text.slice(i + 2, j).trim().split(/\s+/)
      pos.push(+p[0], +p[1], +p[2])
    } else if (c0 === 118 && c1 === 116 /* t */) {
      const p = text.slice(i + 3, j).trim().split(/\s+/)
      uv.push(+p[0], +p[1])
    } else if (c0 === 102 /* f */ && c1 === 32) {
      const p = text.slice(i + 2, j).trim().split(/\s+/)
      for (const c of p) {
        const s = c.split('/')
        corners.push(+s[0] - 1, s[1] ? +s[1] - 1 : -1)
      }
      faceStart.push(corners.length / 2)
    }
    i = j + 1
  }
  return {
    pos: Float32Array.from(pos),
    uv: Float32Array.from(uv),
    corners: Int32Array.from(corners), // pairs (v, vt)
    faceStart: Int32Array.from(faceStart), // face f spans corners [faceStart[f], faceStart[f+1])
    faceCount: faceStart.length - 1,
  }
}
