import { test } from 'node:test'
import assert from 'node:assert/strict'
import { brightness, layoutSheet, paintOrder, shadeStops } from './fold.js'
import { facesViewer, pieceMatrix } from './homography.js'

const L = 480
const PANELS = 3
const H = L / PANELS
const CY = 470
const P = 1500
const base = { o1: 1, o2: 1, soft: 5, flip: 1, flipDir: 1, lift: 0, bow: 0, cy: CY, dy: 0 }
const sheet = (over) => layoutSheet(L, PANELS, { ...base, ...over })
const end = (s) => {
  const len = (s.vb - s.va) * s.k
  return { y: s.y0 + len * Math.cos(s.theta), z: s.z0 + len * Math.sin(s.theta) }
}

test('open: one flat sheet, centred, at the screen plane', () => {
  const { strips, top, bottom } = sheet({})
  assert.ok(Math.abs(top - (CY - L / 2)) < 1e-6, `${top}`)
  assert.ok(Math.abs(bottom - (CY + L / 2)) < 1e-6, `${bottom}`)
  for (const s of strips) {
    assert.ok(Math.abs(s.theta) < 1e-9)
    assert.ok(Math.abs(s.z0) < 1e-9)
  }
})

test('folded: a packet a third of the letter tall and about as thin as paper', () => {
  for (const flip of [0, 1]) {
    const { strips, top, bottom } = sheet({ o1: 0, o2: 0, flip })
    assert.ok(Math.abs(bottom - top - H) < 2, `height ${bottom - top}`)
    const zs = strips.flatMap((s) => [s.z0, end(s).z])
    const thick = Math.max(...zs) - Math.min(...zs)
    assert.ok(thick < 3, `thickness ${thick}`)
  }
})

test('the strips join end to end, in every pose', () => {
  for (const o of [0, 0.2, 0.5, 0.8, 1.04]) {
    for (const flip of [0, 0.3, 0.5, 0.7, 1]) {
      const { strips } = sheet({ o1: o, o2: Math.max(0, o - 0.1), flip, bow: 6 })
      for (let i = 1; i < strips.length; i++) {
        const a = end(strips[i - 1])
        assert.ok(Math.abs(a.y - strips[i].y0) < 1e-6 && Math.abs(a.z - strips[i].z0) < 1e-6, `gap at ${i}, o=${o} flip=${flip}`)
      }
    }
  }
})

test('flipped over, the outside (the bottom panel’s back) faces the viewer and reads upright', () => {
  const { strips } = sheet({ o1: 0, o2: 0, flip: 0 })
  const bottomPanel = strips.filter((s) => s.va >= 2 * H + 1)
  // nearest to the viewer, and seen from behind
  const front = Math.max(...strips.map((s) => s.z0))
  for (const s of bottomPanel) {
    assert.ok(s.z0 > front - 0.2, 'the bottom panel is the front layer')
    const m = pieceMatrix(26, s.y0, s.z0, s.theta, s.va, 201, CY, P, s.k)
    assert.equal(facesViewer(m, s.va), false, 'its back is what shows')
  }
  // its far end (v = L) is at the top of the card: so content stored at (u, L − v) is upright
  const first = bottomPanel[0]
  const last = bottomPanel[bottomPanel.length - 1]
  assert.ok(end(last).y < first.y0)
})

test('the middle panel shows its front until it passes edge-on', () => {
  const middle = (o) => sheet({ o1: o, o2: o }).strips.find((s) => s.va > H + 6 && s.vb < 2 * H - 6)
  const at = (o) => {
    const s = middle(o)
    return facesViewer(pieceMatrix(26, s.y0, s.z0, s.theta, s.va, 201, CY, P, s.k), s.va)
  }
  assert.equal(at(0.7), true) // φ = 54°: tilted back, text visible (the reference frame)
  assert.equal(at(0.2), false) // φ = 144°: folded behind the top panel, back showing
})

// Cast a ray per screen row; the strip nearest the eye along it must be painted after every
// other strip that ray crosses.
function checkOrder(strips, ey) {
  const order = paintOrder(strips, ey, P)
  assert.equal(new Set(order).size, strips.length)
  const rank = new Array(strips.length)
  order.forEach((i, r) => (rank[i] = r))
  const segs = strips.map((s) => {
    const e = end(s)
    return { ya: s.y0, za: s.z0, yb: e.y, zb: e.z }
  })
  let checked = 0
  for (let ys = 150; ys <= 800; ys += 0.37) {
    const hits = []
    segs.forEach((g, i) => {
      // solve for t where the segment projects to ys
      const den = g.yb - g.ya + ((ys - ey) * (g.zb - g.za)) / P
      if (Math.abs(den) < 1e-9) return
      const t = ((ys - ey) * (1 - g.za / P) - (g.ya - ey)) / den
      if (t < 1e-4 || t > 1 - 1e-4) return
      hits.push({ i, z: g.za + t * (g.zb - g.za) })
    })
    if (hits.length < 2) continue
    hits.sort((a, b) => b.z - a.z)
    if (hits[0].z - hits[1].z < 1e-4) continue
    for (const h of hits.slice(1)) assert.ok(rank[hits[0].i] > rank[h.i], `row ${ys.toFixed(2)}: ${hits[0].i} must be after ${h.i}`)
    checked++
  }
  return checked
}

test('paint order matches a brute-force ray cast across the whole open, flip included', () => {
  let rows = 0
  for (let k = 0; k <= 40; k++) {
    const t = k / 40
    // the open as it runs: flip first, then the creases, the second trailing
    const flip = Math.min(1, t / 0.4)
    const o1 = Math.max(0, Math.min(1.05, (t - 0.3) / 0.6))
    const o2 = Math.max(0, Math.min(1.05, (t - 0.36) / 0.6))
    for (const ey of [CY, CY - 120, CY + 140]) {
      rows += checkOrder(sheet({ o1, o2, flip, lift: 60 * Math.sin(Math.PI * flip), bow: 4 * Math.sin(t * 7) }).strips, ey)
      rows += checkOrder(sheet({ o1, o2, flip, flipDir: -1 }).strips, ey)
    }
  }
  assert.ok(rows > 200, `only ${rows} overlapping rows checked`)
})

test('light: flat is full brightness, tilting away greys it, the back mirrors the front', () => {
  const light = { tilt: 8, ambient: 0.42 }
  assert.ok(Math.abs(brightness(0, 1, light) - 1) < 1e-9)
  assert.ok(brightness(-1, 1, light) < 0.85)
  assert.ok(Math.abs(brightness(Math.PI, -1, light) - 1) < 1e-9)
  assert.ok(brightness(0, -1, light) <= 0.5)
})

test('shading stops are ordered and cover the sheet; the shelf card shows no crease shadow', () => {
  const light = { tilt: 8, ambient: 0.42, memory: 2.6, creaseShadow: 0.32 }
  const s = sheet({ o1: 0.5, o2: 0.4 })
  for (const side of [1, -1]) {
    const { pos, val } = shadeStops(s, L, side, light)
    assert.equal(pos[0], 0)
    assert.equal(pos[pos.length - 1], 1)
    for (let i = 1; i < pos.length; i++) assert.ok(pos[i] >= pos[i - 1])
    for (const v of val) assert.ok(v >= 0 && v <= 1)
  }
  // folded and flipped: the visible outside (the back, over the bottom panel) is evenly lit
  const shelf = sheet({ o1: 0, o2: 0, flip: 0 })
  const { pos, val } = shadeStops(shelf, L, -1, light)
  const outside = val.filter((_, i) => pos[i] > 2 / 3 + 0.01)
  assert.ok(Math.max(...outside) - Math.min(...outside) < 0.02, `${Math.min(...outside)}–${Math.max(...outside)}`)
})
