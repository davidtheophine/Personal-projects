// Endless arrangements of a collection round one item in the middle (the Stamp Lab's field).
//
// Everything is in tiles: 1 tile is the spacing of two neighbours. Seed 0 sits at the origin and
// the rest are numbered outward, without end. Each arrangement gives:
//   at(n)                    the seed's [x, y]
//   inRect(x0, y0, x1, y1)   every seed whose centre lies in the rect (indices, any order)
//   nearest(x, y)            the seed nearest a point
//
// The sunflower is Vogel's model of a sunflower head ("A better way to construct the sunflower
// head", Mathematical Biosciences, 1979). Seed n turns n × the golden angle (137.508°) and sits at
// radius c·√n, on Fermat's spiral. Every seed gets the same area, so the head never thins or
// crowds, and the spiral arms (13, 21, 34, 55: Fibonacci numbers) appear without being drawn.

export const GOLDEN = Math.PI * (3 - Math.sqrt(5)) // 137.508°, in radians
export const GOLDEN_DEG = (GOLDEN * 180) / Math.PI
const TAU = Math.PI * 2
// the sunflower's c for neighbours 1 tile apart, measured: with ROOM 2.3, the nearest neighbours
// are 0.99–1.02 tiles apart over the first 20,000 seeds
const SUN_C = 0.6

export const ARRANGEMENTS = [
  { key: 'sunflower', label: 'Sunflower', note: 'Seed n turns n × 137.5° (the golden angle), at radius c·√n: every seed the same room, the spiral arms appearing on their own.' },
  { key: 'rings', label: 'Rings', note: 'Rings one tile apart, each as full as it can be, each turned by the golden angle so no seams line up.' },
  { key: 'honeycomb', label: 'Honeycomb', note: 'A honeycomb, filled ring by ring from the middle: the Badge Lab’s canvas.' },
  { key: 'spiral', label: 'Spiral', note: 'One arm, wound like a record’s groove, one tile between turns.' },
  { key: 'grid', label: 'Grid', note: 'Rows and columns, filled square by square from the middle.' },
  { key: 'masonry', label: 'Masonry', note: 'A wall of columns, some far wider than the rest (their stamps far bigger), each stamp at its own shape, without end.' },
]

// each arrangement's own dials, and their defaults
export const ARRANGE_DIALS = {
  sunflower: {
    angle: { label: 'Angle', min: 130, max: 145, step: 0.01, default: GOLDEN_DEG },
    spacing: { label: 'Spacing', min: 0.85, max: 1.6, step: 0.01, default: 1 },
    // below about 1.8 the first seeds crowd the middle — at 0 the one in focus and its neighbour
    // are half a tile apart, and their stamps overlap — so that's where the dial starts
    room: { label: 'Centre room', min: 1.8, max: 8, step: 0.1, default: 2.3 },
  },
  rings: { spacing: { label: 'Spacing', min: 0.85, max: 1.6, step: 0.01, default: 1 } },
  honeycomb: { spacing: { label: 'Spacing', min: 0.85, max: 1.6, step: 0.01, default: 1 } },
  spiral: {
    spacing: { label: 'Spacing', min: 0.85, max: 1.6, step: 0.01, default: 1 },
    room: { label: 'Centre room', min: 1, max: 3, step: 0.05, default: 1.1 },
  },
  grid: { spacing: { label: 'Spacing', min: 0.85, max: 1.6, step: 0.01, default: 1 } },
  masonry: {
    spacing: { label: 'Spacing', min: 0.5, max: 3, step: 0.01, default: 1 },
    sizes: { label: 'Big ones', min: 0, max: 1.6, step: 0.01, default: 1 },
    stagger: { label: 'Stagger', min: 0, max: 1, step: 0.01, default: 0.7 },
  },
}
// the round arrangements (a stamp is fitted by its diagonal, so turned it never reaches the next)
export const ROUND = new Set(['sunflower', 'rings', 'spiral'])

/** An arrangement's settings with every dial filled in. */
export function settingsOf(kind, given = {}) {
  const dials = ARRANGE_DIALS[kind] || {}
  const out = {}
  for (const [k, d] of Object.entries(dials)) out[k] = typeof given[k] === 'number' && Number.isFinite(given[k]) ? Math.min(d.max, Math.max(d.min, given[k])) : d.default
  return out
}

const wrapPi = (a) => a - TAU * Math.floor((a + Math.PI) / TAU)
const mod = (a, n) => ((a % n) + n) % n

// The ring of radii and the window of angles a rect covers, seen from the origin:
// [r0, r1, t0, span], with every point of the rect at a radius in [r0, r1] and an angle in
// [t0, t0 + span]. A rect round the origin covers every angle (span = TAU).
export function cover(x0, y0, x1, y1) {
  const nx = Math.min(Math.max(0, x0), x1)
  const ny = Math.min(Math.max(0, y0), y1)
  const r0 = Math.hypot(nx, ny)
  const r1 = Math.max(Math.hypot(x0, y0), Math.hypot(x1, y0), Math.hypot(x0, y1), Math.hypot(x1, y1))
  if (r0 < 1e-9) return [0, r1, 0, TAU]
  const tc = Math.atan2((y0 + y1) / 2, (x0 + x1) / 2)
  let lo = 0
  let hi = 0
  for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
    const d = wrapPi(Math.atan2(y, x) - tc)
    if (d < lo) lo = d
    if (d > hi) hi = d
  }
  // (a hair wider, so a point on the window's edge never falls outside it by rounding)
  return [r0, r1, mod(tc + lo - 1e-9, TAU), hi - lo + 2e-9]
}

const inside = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1

// --- the sunflower ---------------------------------------------------------------------------------
function sunflower(o) {
  const a = (o.angle * Math.PI) / 180
  const c = SUN_C * o.spacing
  const room = o.room
  const arms = new Map()
  const at = (n) => {
    if (n <= 0) return [0, 0]
    const r = c * Math.sqrt(n + room)
    const t = (n * a) % TAU
    return [r * Math.cos(t), r * Math.sin(t)]
  }
  // every seed whose radius is in [r0, r1] and angle in [t0, t0 + span] (visit(n)), stepping the
  // angle on (no trig) and taking it afresh every so often so it never drifts
  const scan = (r0, r1, t0, span, visit) => {
    if (r0 <= 0) visit(0)
    const n0 = Math.max(1, Math.floor((r0 / c) ** 2 - room))
    const n1 = Math.ceil((r1 / c) ** 2 - room)
    const all = span >= TAU
    let t = (n0 * a) % TAU
    for (let n = n0; n <= n1; n++) {
      if (((n - n0) & 4095) === 0) t = (n * a) % TAU
      if (all) visit(n)
      else {
        let d = t - t0
        if (d < 0) d += TAU
        if (d <= span) visit(n)
      }
      t += a
      if (t >= TAU) t -= TAU
    }
  }
  return {
    at,
    inRect(x0, y0, x1, y1) {
      const out = []
      const [r0, r1, t0, span] = cover(x0, y0, x1, y1)
      scan(r0, r1, t0, span, (n) => {
        const [x, y] = at(n)
        if (inside(x, y, x0, y0, x1, y1)) out.push(n)
      })
      return out
    },
    nearest(x, y) {
      // the nearest seed to any point is under a tile away: look within 1.6 tiles of it
      const R = 1.6 * o.spacing
      let best = 0
      let bd = Math.hypot(x, y)
      const [r0, r1, t0, span] = cover(x - R, y - R, x + R, y + R)
      scan(r0, r1, t0, span, (n) => {
        const [px, py] = at(n)
        const d = Math.hypot(px - x, py - y)
        if (d < bd) {
          bd = d
          best = n
        }
      })
      return best
    },
    radius: (n) => (n <= 0 ? 0 : c * Math.sqrt(n + room)),
    arm: (n) => {
      let a = arms.get(n)
      if (a === undefined) {
        if (arms.size > 200000) arms.clear()
        a = sunArm(at, n)
        arms.set(n, a)
      }
      return a
    },
  }
}

// the way the sunflower's arm runs through seed n: towards its nearest neighbour a Fibonacci
// number of seeds on (the arms are the parastichies: 8, 13, 21, 34, 55… seeds apart), remembered
const FIBS = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181, 6765]
function sunArm(at, n) {
  const [x, y] = at(n)
  let best = Infinity
  let a = Math.atan2(y, x) + Math.PI / 2
  for (const F of FIBS) {
    if (F > 3 * Math.sqrt(n + 1) + 10) break
    const [px, py] = at(n + F)
    const d = Math.hypot(px - x, py - y)
    if (d < best) {
      best = d
      a = Math.atan2(py - y, px - x)
    }
  }
  return a
}

// --- rings -------------------------------------------------------------------------------------------
function rings(o) {
  const s = o.spacing
  // ring k (k ≥ 1) at radius k, holding ⌊2πk⌋ seeds, turned by k × the golden angle;
  // starts[k] is its first seed's index
  const starts = [0, 1]
  const count = (k) => (k === 0 ? 1 : Math.floor(TAU * k))
  const startOf = (k) => {
    while (starts.length <= k + 1) {
      const j = starts.length - 1
      starts.push(starts[j] + count(j))
    }
    return starts[k]
  }
  const ringOf = (n) => {
    if (n <= 0) return 0
    // about √(n/π), then step to the exact ring
    let k = Math.max(1, Math.floor(Math.sqrt(n / Math.PI)))
    while (startOf(k) > n) k--
    while (startOf(k + 1) <= n) k++
    return k
  }
  const place = (k, j) => {
    if (k === 0) return [0, 0]
    const t = k * GOLDEN + (TAU * j) / count(k)
    return [k * s * Math.cos(t), k * s * Math.sin(t)]
  }
  const at = (n) => {
    const k = ringOf(n)
    return place(k, n - startOf(k))
  }
  // every seed of ring k in the window [t0, t0 + span]
  const onRing = (k, t0, span, visit) => {
    if (k === 0) {
      visit(0, 0)
      return
    }
    const m = count(k)
    const st = startOf(k)
    if (span >= TAU) {
      for (let j = 0; j < m; j++) visit(st + j, j)
      return
    }
    const step = TAU / m
    const from = mod(t0 - k * GOLDEN, TAU)
    const j0 = Math.floor(from / step)
    const j1 = Math.ceil((from + span) / step)
    for (let jj = j0; jj <= Math.min(j1, j0 + m - 1); jj++) {
      const j = mod(jj, m)
      visit(st + j, j)
    }
  }
  return {
    at,
    inRect(x0, y0, x1, y1) {
      const out = []
      const [r0, r1, t0, span] = cover(x0, y0, x1, y1)
      const k0 = Math.max(0, Math.floor(r0 / s - 0.5))
      const k1 = Math.ceil(r1 / s + 0.5)
      for (let k = k0; k <= k1; k++) {
        onRing(k, t0, span, (n, j) => {
          const [x, y] = place(k, j)
          if (inside(x, y, x0, y0, x1, y1)) out.push(n)
        })
      }
      return out
    },
    nearest(x, y) {
      const r = Math.hypot(x, y) / s
      let best = 0
      let bd = Math.hypot(x, y)
      const t = Math.atan2(y, x)
      for (let k = Math.max(1, Math.floor(r) - 1); k <= Math.ceil(r) + 1; k++) {
        const m = count(k)
        const j = Math.round(mod(t - k * GOLDEN, TAU) / (TAU / m))
        for (let dj = -1; dj <= 1; dj++) {
          const jj = mod(j + dj, m)
          const [px, py] = place(k, jj)
          const d = Math.hypot(px - x, py - y)
          if (d < bd) {
            bd = d
            best = startOf(k) + jj
          }
        }
      }
      return best
    },
    radius: (n) => ringOf(n) * s,
    arm: (n) => {
      const [x, y] = at(n)
      return Math.atan2(y, x) + Math.PI / 2
    },
  }
}

// --- the honeycomb -----------------------------------------------------------------------------------
// axial cells (q, r): x = q + r/2, y = r·√3/2. Ring k (k ≥ 1) holds 6k cells, its first index
// 1 + 3k(k − 1); it starts at (−k, k) and walks its six sides in DIRS' order.
const DIRS = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
]
const HEX_H = Math.sqrt(3) / 2
const hexFirst = (k) => 1 + 3 * k * (k - 1)
export function hexCell(n) {
  if (n <= 0) return [0, 0]
  const k = Math.floor((3 + Math.sqrt(12 * n - 3)) / 6)
  const j = n - hexFirst(k)
  const side = Math.floor(j / k)
  const t = j - side * k
  let q = -k
  let r = k
  for (let s = 0; s < side; s++) {
    q += k * DIRS[s][0]
    r += k * DIRS[s][1]
  }
  return [q + t * DIRS[side][0], r + t * DIRS[side][1]]
}
export function hexIndex(q, r) {
  const k = (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2
  if (k === 0) return 0
  let side
  let t
  if (r === k && q < 0) [side, t] = [0, q + k]
  else if (q + r === k && q >= 0 && q < k) [side, t] = [1, q]
  else if (q === k && r <= 0 && r > -k) [side, t] = [2, -r]
  else if (r === -k && q > 0) [side, t] = [3, k - q]
  else if (q + r === -k && q <= 0 && q > -k) [side, t] = [4, -q]
  else [side, t] = [5, r]
  return hexFirst(k) + side * k + t
}
function honeycomb(o) {
  const s = o.spacing
  const pos = (q, r) => [(q + r / 2) * s, r * HEX_H * s]
  return {
    at: (n) => pos(...hexCell(n)),
    inRect(x0, y0, x1, y1) {
      const out = []
      const r0 = Math.floor(y0 / (HEX_H * s)) - 1
      const r1 = Math.ceil(y1 / (HEX_H * s)) + 1
      for (let r = r0; r <= r1; r++) {
        const q0 = Math.floor(x0 / s - r / 2) - 1
        const q1 = Math.ceil(x1 / s - r / 2) + 1
        for (let q = q0; q <= q1; q++) {
          const [x, y] = pos(q, r)
          if (inside(x, y, x0, y0, x1, y1)) out.push(hexIndex(q, r))
        }
      }
      return out
    },
    nearest(x, y) {
      // round the fractional cell, in cube coordinates
      const rf = y / (HEX_H * s)
      const qf = x / s - rf / 2
      const sf = -qf - rf
      let q = Math.round(qf)
      let r = Math.round(rf)
      const c = Math.round(sf)
      const dq = Math.abs(q - qf)
      const dr = Math.abs(r - rf)
      const ds = Math.abs(c - sf)
      if (dq > dr && dq > ds) q = -r - c
      else if (dr > ds) r = -q - c
      return hexIndex(q, r)
    },
    radius: (n) => {
      const [q, r] = hexCell(n)
      return Math.hypot(...pos(q, r))
    },
    arm: (n) => {
      const [x, y] = pos(...hexCell(n))
      return Math.atan2(y, x) + Math.PI / 2
    },
  }
}

// --- the spiral ----------------------------------------------------------------------------------------
// one Archimedean arm r = β·θ (β = spacing / 2π: one spacing between turns), seeds one spacing apart
// along it from radius `room`; its length from the middle is L(θ) = β/2 · (θ√(1 + θ²) + asinh θ)
function spiral(o) {
  const s = o.spacing
  const beta = s / TAU
  const L = (t) => (beta / 2) * (t * Math.sqrt(1 + t * t) + Math.asinh(t))
  const t0 = (o.room * s) / beta
  const L0 = L(t0)
  // the angle `len` along the arm (Newton, from the arm's far-out shape)
  const angleAt = (len) => {
    let t = Math.max(t0, Math.sqrt((2 * len) / beta))
    for (let i = 0; i < 5; i++) {
      const f = L(t) - len
      t -= f / (beta * Math.sqrt(1 + t * t))
    }
    return t
  }
  const thetaOf = (n) => angleAt(L0 + (n - 1) * s)
  const at = (n) => {
    if (n <= 0) return [0, 0]
    const t = thetaOf(n)
    const r = beta * t
    return [r * Math.cos(t), r * Math.sin(t)]
  }
  // (fractional) seed number at angle t of the arm
  const seedAt = (t) => (L(t) - L0) / s + 1
  return {
    at,
    inRect(x0, y0, x1, y1) {
      const out = []
      const [r0, r1, w0, span] = cover(x0, y0, x1, y1)
      if (r0 <= 0) out.push(0)
      const tMin = Math.max(t0, r0 / beta - TAU)
      const tMax = r1 / beta + TAU
      const visitRange = (ta, tb) => {
        const na = Math.max(1, Math.floor(seedAt(Math.max(t0, ta))) - 1)
        const nb = Math.ceil(seedAt(tb)) + 1
        for (let n = na; n <= nb; n++) {
          const [x, y] = at(n)
          if (inside(x, y, x0, y0, x1, y1)) out.push(n)
        }
      }
      if (span >= TAU) visitRange(tMin, tMax)
      else {
        // each turn of the arm, only where it crosses the window
        const m0 = Math.floor((tMin - w0) / TAU) - 1
        const m1 = Math.ceil((tMax - w0) / TAU) + 1
        for (let m = m0; m <= m1; m++) {
          const ta = Math.max(tMin, w0 + TAU * m)
          const tb = Math.min(tMax, w0 + span + TAU * m)
          if (tb >= ta && tb >= t0) visitRange(ta, tb)
        }
      }
      return [...new Set(out)]
    },
    nearest(x, y) {
      const r = Math.hypot(x, y)
      let best = 0
      let bd = r
      const w = mod(Math.atan2(y, x), TAU)
      const m0 = Math.floor((r / beta - w) / TAU)
      for (let m = m0 - 1; m <= m0 + 2; m++) {
        const t = w + TAU * m
        if (t < t0 - TAU) continue
        const n0 = Math.round(seedAt(Math.max(t0, t)))
        for (let n = Math.max(1, n0 - 2); n <= n0 + 2; n++) {
          const [px, py] = at(n)
          const d = Math.hypot(px - x, py - y)
          if (d < bd) {
            bd = d
            best = n
          }
        }
      }
      return best
    },
    radius: (n) => (n <= 0 ? 0 : beta * thetaOf(n)),
    arm: (n) => {
      // the arm's own tangent there
      const t = n <= 0 ? t0 : thetaOf(n)
      const r = beta * t
      return Math.atan2(beta * Math.sin(t) + r * Math.cos(t), beta * Math.cos(t) - r * Math.sin(t))
    },
  }
}

// --- the grid ----------------------------------------------------------------------------------------------
// square k (k ≥ 1) holds the 8k cells round the (2k − 1)² before it: up its right side, along its
// top, down its left, along its foot (y grows downward)
export function gridCell(n) {
  if (n <= 0) return [0, 0]
  const k = Math.floor((Math.sqrt(n) + 1) / 2)
  const j = n - (2 * k - 1) ** 2
  const side = Math.floor(j / (2 * k))
  const t = j - side * 2 * k
  if (side === 0) return [k, k - 1 - t]
  if (side === 1) return [k - 1 - t, -k]
  if (side === 2) return [-k, -k + 1 + t]
  return [-k + 1 + t, k]
}
export function gridIndex(x, y) {
  const k = Math.max(Math.abs(x), Math.abs(y))
  if (k === 0) return 0
  const base = (2 * k - 1) ** 2
  if (x === k && y < k) return base + (k - 1 - y)
  if (y === -k && x < k) return base + 2 * k + (k - 1 - x)
  if (x === -k && y > -k) return base + 4 * k + (y + k - 1)
  return base + 6 * k + (x + k - 1)
}
function grid(o) {
  const s = o.spacing
  return {
    at: (n) => {
      const [i, j] = gridCell(n)
      return [i * s, j * s]
    },
    inRect(x0, y0, x1, y1) {
      const out = []
      for (let j = Math.ceil(y0 / s); j <= Math.floor(y1 / s); j++) for (let i = Math.ceil(x0 / s); i <= Math.floor(x1 / s); i++) out.push(gridIndex(i, j))
      return out
    },
    nearest: (x, y) => gridIndex(Math.round(x / s), Math.round(y / s)),
    radius: (n) => {
      const [i, j] = gridCell(n)
      return Math.hypot(i, j) * s
    },
    arm: (n) => {
      const [i, j] = gridCell(n)
      return Math.atan2(j, i) + Math.PI / 2
    },
  }
}

// --- masonry ----------------------------------------------------------------------------------------------
// Columns of different widths (a narrow one a tile; some far wider, their stamps far bigger), each an
// endless stack of the items at their own shapes a gutter apart. Each column starts at its own height
// and deals the items from its own place in the list (a golden step on from the last), so the wall
// never lines up. It deals its own items (`itemAt`) and gives each seed its own box (`box`): seed n
// is column c, row i (both any integer), paired (Cantor, over zig-zagged integers), seed 0 at 0, 0.
const MASONRY_COLUMNS = [1, 1, 1.8, 1, 1.35, 1, 1, 2.6, 1, 1.35, 1, 1.8]
const zig = (v) => (v >= 0 ? 2 * v : -2 * v - 1)
const unzig = (a) => (a % 2 === 0 ? a / 2 : -(a + 1) / 2)
export const pairOf = (c, i) => {
  const a = zig(c)
  const b = zig(i)
  return ((a + b) * (a + b + 1)) / 2 + b
}
export const unpair = (n) => {
  const w = Math.floor((Math.sqrt(8 * n + 1) - 1) / 2)
  const b = n - (w * (w + 1)) / 2
  return [unzig(w - b), unzig(b)]
}
const hash01 = (v) => {
  let h = Math.imul(v ^ 0x9e3779b9, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
function masonry(o, items) {
  const list = items && items.length ? items : [1.25, 0.8, 1, 1.3, 0.75, 1.1].map((aspect) => ({ aspect }))
  const aspects = list.map((it) => (it && it.aspect > 0 ? it.aspect : 1.2))
  const works = list.map((it, i) => (it && it.work !== undefined && it.work !== null ? it.work : `#${i}`))
  const N = aspects.length
  const gut = 0.14 * o.spacing
  const P = MASONRY_COLUMNS.length
  const widths = MASONRY_COLUMNS.map((w) => (w === 1 ? 1 : 1 + (w - 1) * o.sizes))
  const colX = []
  let acc = 0
  for (let j = 0; j < P; j++) {
    colX.push(acc)
    acc += widths[j] + gut
  }
  const periodW = acc
  const avg = aspects.reduce((a, b) => a + b, 0) / N
  const offsets = widths.map((w, j) => -o.stagger * hash01(j * 7919 + 13) * (avg + gut) * w)
  // the wall repeats every P columns, each period dealing the list K on from the last
  const K = Math.max(1, Math.round(N * 0.382))
  const step = Math.max(1, Math.round(N * 0.618))
  // one period's columns, built row by row as they're needed (down from row 0, up from row -1):
  // each row takes, from its column's own turn through the list, the first stamp that isn't the
  // one above or below it, nor one beside it (nor, if it can help it, another print of its work)
  const cols = widths.map((w, j) => {
    const order = Array.from({ length: N }, (_, k) => (j * step + k) % N)
    return { j, w, off: offsets[j], down: [], up: [], qDown: order.slice(), qUp: order.slice().reverse() }
  })
  // rows of column j overlapping [y0, y1] (built that far first), as { top, h, item } in this period
  const beside = (j, y0, y1) => {
    reach(j, y0)
    reach(j, y1)
    const c = cols[j]
    const out = []
    for (const r of c.up) if (r.top < y1 && r.top + r.h > y0) out.push(r)
    for (const r of c.down) if (r.top < y1 && r.top + r.h > y0) out.push(r)
    return out
  }
  // the items beside a row of column j spanning [y0, y1], as this period sees them
  const neighbours = (j, y0, y1) => {
    const out = []
    if (j > 0) for (const r of beside(j - 1, y0, y1)) out.push(r.item)
    // the last column's right is the next period's first (its items K on)
    if (j === P - 1) for (const r of beside(0, y0, y1)) out.push((r.item + K) % N)
    return out
  }
  const pick = (c, queue, along, spanOf) => {
    let best = -1
    let bestPen = Infinity
    for (let t = 0; t < queue.length; t++) {
      const item = queue[t]
      if (item === along && N > 1) continue
      const [y0, y1] = spanOf(item)
      let pen = 0
      for (const b of neighbours(c.j, y0, y1)) {
        if (b === item) pen += 100
        else if (works[b] === works[item]) pen += 1
      }
      if (pen < bestPen) {
        bestPen = pen
        best = t
        if (pen === 0) break
      }
    }
    if (best < 0) best = 0
    const [item] = queue.splice(best, 1)
    queue.push(item)
    return item
  }
  const grow = (j, down) => {
    const c = cols[j]
    if (down) {
      const last = c.down[c.down.length - 1]
      const top = last ? last.top + last.h + gut : c.off
      const along = last ? last.item : c.up.length ? c.up[0].item : -1
      const item = pick(c, c.qDown, along, (it) => [top, top + c.w * aspects[it]])
      c.down.push({ top, h: c.w * aspects[item], item })
    } else {
      const first = c.up[c.up.length - 1]
      const bottom = first ? first.top - gut : c.off - gut
      const along = first ? first.item : c.down.length ? c.down[0].item : -1
      const item = pick(c, c.qUp, along, (it) => [bottom - c.w * aspects[it], bottom])
      c.up.push({ top: bottom - c.w * aspects[item], h: c.w * aspects[item], item })
    }
  }
  // build column j until it reaches y (in its own, uncentred, tiles)
  function reach(j, y) {
    const c = cols[j]
    if (!c.down.length) grow(j, true)
    while (c.down[c.down.length - 1].top + c.down[c.down.length - 1].h < y) grow(j, true)
    if (!c.up.length) grow(j, false)
    while (c.up[c.up.length - 1].top > y) grow(j, false)
  }
  const row = (j, i) => {
    const c = cols[j]
    if (i >= 0) {
      while (c.down.length <= i) grow(j, true)
      return c.down[i]
    }
    while (c.up.length < -i) grow(j, false)
    return c.up[-i - 1]
  }
  const split = (col) => [mod(col, P), Math.floor(col / P)]
  const widthOf = (col) => widths[mod(col, P)]
  const leftOf = (col) => Math.floor(col / P) * periodW + colX[mod(col, P)]
  const r00 = row(0, 0)
  const cx0 = leftOf(0) + widthOf(0) / 2
  const cy0 = r00.top + r00.h / 2
  const centre = (col, i) => {
    const r = row(mod(col, P), i)
    return [leftOf(col) + widthOf(col) / 2 - cx0, r.top + r.h / 2 - cy0]
  }
  const itemOf = (col, i) => {
    const [j, q] = split(col)
    return mod(row(j, i).item + q * K, N)
  }
  const heightOf = (col, i) => row(mod(col, P), i).h
  const colAt = (x) => {
    const X = x + cx0
    const k = Math.floor(X / periodW)
    const xr = X - k * periodW
    let j = P - 1
    for (let t = 0; t < P; t++) {
      if (xr < colX[t] + widths[t] + gut) {
        j = t
        break
      }
    }
    return k * P + j
  }
  // the row of a column whose span (with its gutter) holds y
  const rowAt = (col, y) => {
    const j = mod(col, P)
    const Y = y + cy0
    reach(j, Y)
    const c = cols[j]
    if (Y >= c.off) {
      let lo = 0
      let hi = c.down.length - 1
      while (lo < hi) {
        const m = (lo + hi + 1) >> 1
        if (c.down[m].top <= Y) lo = m
        else hi = m - 1
      }
      return lo
    }
    let lo = 0
    let hi = c.up.length - 1
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (c.up[m].top <= Y) hi = m
      else lo = m + 1
    }
    return -lo - 1
  }
  const maxW = Math.max(...widths)
  return {
    at: (n) => centre(...unpair(n)),
    box: (n) => {
      const [c, i] = unpair(n)
      return [widthOf(c), heightOf(c, i)]
    },
    itemAt: (n) => {
      const [c, i] = unpair(n)
      return itemOf(c, i)
    },
    inRect(x0, y0, x1, y1) {
      const out = []
      for (let c = colAt(x0 - maxW); c <= colAt(x1 + maxW); c++) {
        for (let i = rowAt(c, y0) - 1; i <= rowAt(c, y1) + 1; i++) {
          const [x, y] = centre(c, i)
          if (inside(x, y, x0, y0, x1, y1)) out.push(pairOf(c, i))
        }
      }
      return out
    },
    nearest(x, y) {
      let best = 0
      let bd = Infinity
      const c0 = colAt(x)
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        const i0 = rowAt(c, y)
        for (let i = i0 - 1; i <= i0 + 1; i++) {
          const [px, py] = centre(c, i)
          const d = Math.hypot(px - x, py - y)
          if (d < bd) {
            bd = d
            best = pairOf(c, i)
          }
        }
      }
      return best
    },
    radius: (n) => Math.hypot(...centre(...unpair(n))),
    arm: () => Math.PI / 2,
    gutter: gut,
  }
}

const MAKERS = { sunflower, rings, honeycomb, spiral, grid, masonry }

/**
 * An arrangement by its key, with its settings (any left out take their defaults). Masonry also
 * takes the items (`[{ aspect }]`, each one's height over its width): it deals them itself.
 */
export function arrangement(kind, given = {}, items = null) {
  const k = MAKERS[kind] ? kind : 'sunflower'
  const o = settingsOf(k, given)
  const a = MAKERS[k](o, items)
  a.kind = k
  a.settings = o
  a.round = ROUND.has(k)
  a.key = `${k}|${Object.values(o).join(',')}${k === 'masonry' && items ? `|${items.map((it) => (it.aspect || 0).toFixed(3)).join(',')}` : ''}`
  a.spacing = o.spacing
  a.gapAt = a.box ? () => 1 : gapper(a)
  return a
}

/**
 * The room a seed has: how far (tiles) its nearest other seed is, worked out once per seed and
 * kept. An item is drawn to fit in it, so however tight the dials are set — Spacing below 1, a
 * sunflower with no Centre room, where the seeds nearest the middle crowd — two of them can never
 * reach each other. (Masonry deals its own slots and gutters: its room is always its slot.)
 */
function gapper(a) {
  const kept = new Map()
  return (n) => {
    const hit = kept.get(n)
    if (hit !== undefined) return hit
    const [x, y] = a.at(n)
    const R = 2.2 * (a.spacing || 1)
    let best = Infinity
    for (const m of a.inRect(x - R, y - R, x + R, y + R)) {
      if (m === n) continue
      const [px, py] = a.at(m)
      const d = Math.hypot(px - x, py - y)
      if (d < best) best = d
    }
    if (!Number.isFinite(best)) best = a.spacing || 1
    kept.set(n, best)
    return best
  }
}

/** The first `count` seeds of an arrangement, fitted to a w × h box (for its little diagram). */
export function glyph(kind, given = {}, count = 60, w = 40, h = 28) {
  const a = arrangement(kind, given)
  const pts = []
  for (let n = 0; n < count; n++) pts.push(a.at(n))
  const R = Math.max(...pts.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y) * (w / h)))) || 1
  const k = (w / 2 - 2) / R
  return pts.map(([x, y]) => [w / 2 + x * k, h / 2 + y * k])
}

// --- which item goes on which seed -------------------------------------------------------------------
// Seed by seed from the middle, each takes the item used longest ago that none of its neighbours
// already holds, nor another print of the same work, nor (softly) the same envelope or kind. So the
// first N seeds hold every item once, in the list's order (the heart of the flower), and copies come
// round as far apart as they can. Items: [{ work, look?, kind? }], the middle one first.
export const DEAL_SEEDS = 40000
export function deal(arr, items, count = DEAL_SEEDS) {
  const N = items.length
  const table = new Int32Array(count)
  if (!N) return { table, count, itemAt: () => -1 }
  const R = 1.45 * arr.spacing // a neighbour: within this of a seed
  const grid = new Map()
  const cellKey = (ix, iy) => ix * 131071 + iy
  const xs = new Float64Array(count)
  const ys = new Float64Array(count)
  const last = new Float64Array(N)
  for (let i = 0; i < N; i++) last[i] = i - N - 1 // never used yet: the list's order
  // the items sharing a work, or an envelope, with each
  const group = (f) => {
    const by = new Map()
    items.forEach((it, i) => {
      const k = f(it)
      if (k === null || k === undefined) return
      if (!by.has(k)) by.set(k, [])
      by.get(k).push(i)
    })
    return items.map((it) => (f(it) === null || f(it) === undefined ? [] : by.get(f(it))))
  }
  const sameWork = group((it) => it.work)
  const sameLook = group((it) => it.look)
  const kindOf = items.map((it) => (it.kind === undefined || it.kind === null ? -1 : it.kind === 'envelope' ? 1 : 0))
  const pen = new Float64Array(N)
  const touched = []
  for (let n = 0; n < count; n++) {
    const [x, y] = arr.at(n)
    xs[n] = x
    ys[n] = y
    const ix = Math.floor(x / R)
    const iy = Math.floor(y / R)
    let kinds0 = 0
    let kinds1 = 0
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        const list = grid.get(cellKey(ix + a, iy + b))
        if (!list) continue
        for (const m of list) {
          if (Math.hypot(xs[m] - x, ys[m] - y) > R) continue
          const j = table[m]
          // the same item: never; another print of its work: hardly ever; the same envelope, or
          // (in a mix) the same kind as its neighbours: rather not
          pen[j] += 1000
          touched.push(j)
          for (const w of sameWork[j]) {
            if (w !== j) {
              pen[w] += 100
              touched.push(w)
            }
          }
          for (const l of sameLook[j]) {
            pen[l] += 4
            touched.push(l)
          }
          if (kindOf[j] === 0) kinds0++
          else if (kindOf[j] === 1) kinds1++
        }
      }
    }
    let best = 0
    let bestScore = Infinity
    const span = count + 2 * N
    for (let i = 0; i < N; i++) {
      const p = pen[i] + (kindOf[i] === 0 ? kinds0 : kindOf[i] === 1 ? kinds1 : 0)
      // fewest clashes first, then the longest unused
      const score = p * span + last[i]
      if (score < bestScore) {
        bestScore = score
        best = i
      }
    }
    for (const t of touched) pen[t] = 0
    touched.length = 0
    table[n] = best
    last[best] = n
    const k = cellKey(ix, iy)
    const list = grid.get(k)
    if (list) list.push(n)
    else grid.set(k, [n])
  }
  return { table, count, itemAt: (n) => (n < count ? table[n] : table[n % count]) }
}

/** Pairs of neighbouring seeds among the first `count` (for tests of the deal). */
export function neighbourPairs(arr, count, within = 1.45) {
  const R = within * arr.spacing
  const grid = new Map()
  const pts = []
  const pairs = []
  for (let n = 0; n < count; n++) {
    const [x, y] = arr.at(n)
    pts.push([x, y])
    const ix = Math.floor(x / R)
    const iy = Math.floor(y / R)
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        for (const m of grid.get(`${ix + a},${iy + b}`) || []) if (Math.hypot(pts[m][0] - x, pts[m][1] - y) <= R) pairs.push([m, n])
      }
    }
    const k = `${ix},${iy}`
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push(n)
  }
  return pairs
}
