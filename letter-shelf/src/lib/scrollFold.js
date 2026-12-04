// Reading a long letter on a phone. The sheet lies flat in a reading window, and scrolling draws
// it through. Three ways for it to meet the window's edges:
//
//   plain  it's simply cut off by the window: an ordinary scroll
//   foot   what's still to read waits folded under the foot of the window, and comes up over the
//          fold as you scroll — and goes back under as you scroll back. What you've read slides
//          away at the top, as in an ordinary scroll.
//   both   and what you've read folds away behind at the top too, the same way.
//
// A fold is a tight half-turn the paper travels round, so it's always there however far you
// scroll: a perpetual fold. The paper past it goes on behind the window, out of sight.
//
// Returns the visible sheet as strips, fold.js's kind ({ va, vb, y0, z0, theta, k }: each a flat
// piece from (y0, z0) along heading theta, stretched by k), for pieceMatrix and paintOrder, and
// the screen band it's drawn within (`clip`). Pure maths, worklets.

import { brightness } from './fold.js'

const ARC_STRIPS = 14 // strips in each fold's half-turn

function smooth(e0, e1, x) {
  'worklet'
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

export function arc(strips, cy, r, vStart, vEnd, v0, dir, sheetL) {
  'worklet'
  // a half-turn of radius r about the line (y = cy, z = −r), from the window's edge (φ = 0)
  // round to behind it (φ = π); v = v0 + dir · r · φ along the sheet
  const point = (phi) => ({ y: cy + dir * r * Math.sin(phi), z: -r + r * Math.cos(phi) })
  for (let i = 0; i < ARC_STRIPS; i++) {
    const p0 = (Math.PI * i) / ARC_STRIPS
    const p1 = (Math.PI * (i + 1)) / ARC_STRIPS
    let va = v0 + dir * r * p0
    let vb = v0 + dir * r * p1
    if (dir < 0) {
      const t = va
      va = vb
      vb = t
    }
    // only the paper that's there
    const a = Math.max(va, vStart, 0)
    const b = Math.min(vb, vEnd, sheetL)
    if (b <= a + 1e-6) continue
    // the strip's own ends on the circle (in sheet order: a, then b)
    const pa = dir > 0 ? point((a - v0) / r) : point((v0 - a) / r)
    const pb = dir > 0 ? point((b - v0) / r) : point((v0 - b) / r)
    const dy = pb.y - pa.y
    const dz = pb.z - pa.z
    strips.push({ va: a, vb: b, y0: pa.y, z0: pa.z, theta: Math.atan2(dz, dy), k: Math.hypot(dy, dz) / (b - a) })
  }
}

/**
 * The sheet (sheetL pt long) scrolled by u pt, in a window { top, bottom } (screen y), each fold
 * of radius r. A sheet that fits the window just lies in it, centred.
 */
export function layoutReading(sheetL, u, win, mode, r) {
  'worklet'
  const H = win.bottom - win.top
  const strips = []
  if (sheetL <= H) {
    const top = win.top + (H - sheetL) / 2
    strips.push({ va: 0, vb: sheetL, y0: top, z0: 0, theta: 0, k: 1 })
    return { strips, clip: [top - 1, top + sheetL + 1] }
  }
  const flat = (va, vb) => {
    const a = Math.max(0, va)
    const b = Math.min(sheetL, vb)
    if (b > a + 1e-6) strips.push({ va: a, vb: b, y0: win.top + (a - u), z0: 0, theta: 0, k: 1 })
  }
  if (mode === 'plain') {
    flat(u, u + H)
    return { strips, clip: [win.top, win.bottom] }
  }
  if (mode === 'both') {
    // what's been read goes round the top fold, behind
    arc(strips, win.top, r, u - Math.PI * r, u, u, -1, sheetL)
    flat(u, u + H)
  } else {
    // what's been read slides off the top, flat
    flat(u - win.top, u + H)
  }
  // what's to come waits round the bottom fold
  arc(strips, win.bottom, r, u + H, u + H + Math.PI * r, u + H, 1, sheetL)
  strips.sort((p, q) => p.va - q.va)
  return { strips, clip: mode === 'both' ? [win.top - r - 1, win.bottom + r + 1] : [-1e4, win.bottom + r + 1] }
}

/** How far it can scroll: 0 … the sheet's length past the window. */
export function scrollRange(sheetL, win) {
  'worklet'
  return Math.max(0, sheetL - (win.bottom - win.top))
}

/**
 * Light along the sheet as gradient stops ({ pos: 0–1 of v, val: brightness }) for its front:
 * each strip by how it faces the light (fold.js's brightness: the top fold catches it, the
 * bottom one is in its own shade) — and the creases it was folded on, every `panel` pt, as a
 * letter that's been in an envelope keeps them: its panels lie a few degrees off flat, turn
 * and turn about (light.memory, eased over light.memoryWidth pt either side), and each crease
 * itself is a fine line, a valley's a touch darker, a ridge's a touch lighter.
 */
export function readingShade(strips, sheetL, light, panel) {
  'worklet'
  const n = strips.length
  const from = n ? strips[0].va : 0
  const to = n ? strips[n - 1].vb : sheetL
  const mem = ((light.memory || 0) * Math.PI) / 180
  const spread = light.memoryWidth || 40
  // the sheet's heading at v: its strip's, and the panels' memory
  let at = 0
  const thetaAt = (v) => {
    while (at < n - 1 && v > strips[at].vb) at++
    while (at > 0 && v < strips[at].va) at--
    return strips[at] ? strips[at].theta : 0
  }
  const memoryAt = (v) => {
    if (!(panel > 0) || mem === 0) return 0
    let m = 0
    const k0 = Math.max(1, Math.floor((v - spread) / panel))
    const k1 = Math.min(Math.ceil(sheetL / panel) - 1, Math.ceil((v + spread) / panel))
    for (let k = k0; k <= k1; k++) m += (k % 2 === 1 ? -mem : mem) * smooth(k * panel - spread, k * panel + spread, v)
    // the panels before the first crease in reach: how the sheet was turned coming into them
    for (let k = 1; k < k0; k++) m += k % 2 === 1 ? -mem : mem
    return m
  }
  const lineAt = (v) => {
    if (!(panel > 0)) return 1
    const k = Math.round(v / panel)
    if (k < 1 || k * panel >= sheetL) return 1
    const q = Math.abs(v - k * panel)
    if (q >= 2.6) return 1
    return 1 + (k % 2 === 1 ? -0.028 : 0.016) * (q <= 0.7 ? 1 : 1 - smooth(0.7, 2.6, q))
  }
  // where to sample: every strip's ends and middle, through each memory's ease, at each line
  const vs = [0, sheetL]
  for (const s of strips) vs.push(s.va, (s.va + s.vb) / 2, s.vb)
  if (panel > 0) {
    for (let k = 1; k * panel < sheetL; k++) {
      const c = k * panel
      if (c + spread < from || c - spread > to) continue
      if (mem !== 0) for (let j = -4; j <= 4; j++) vs.push(c + (spread * j) / 4)
      vs.push(c - 2.6, c - 0.7, c + 0.7, c + 2.6)
    }
  }
  vs.sort((a, b) => a - b)
  const pos = []
  const val = []
  for (const v of vs) {
    if (v < 0 || v > sheetL) continue
    const p = v / sheetL
    if (pos.length && p - pos[pos.length - 1] < 1e-6) continue
    pos.push(p)
    val.push(brightness(thetaAt(v) + memoryAt(v), 1, light) * lineAt(v))
  }
  return { pos, val }
}
