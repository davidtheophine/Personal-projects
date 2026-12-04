import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ARRANGEMENTS, GOLDEN, arrangement, cover, deal, glyph, gridCell, gridIndex, hexCell, hexIndex, neighbourPairs, pairOf, settingsOf, unpair } from './arrange.js'

// the lattices (masonry gives each stamp its own box and deals itself: tested on its own below)
const KINDS = ARRANGEMENTS.map((a) => a.key).filter((k) => k !== 'masonry')

// the nearest neighbour of each of the first `count` seeds (brute force over a hash)
function nearestDistances(arr, count) {
  const pts = []
  for (let n = 0; n < count; n++) pts.push(arr.at(n))
  const cell = 2
  const grid = new Map()
  pts.forEach(([x, y], i) => {
    const k = `${Math.floor(x / cell)},${Math.floor(y / cell)}`
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push(i)
  })
  return pts.map(([x, y], i) => {
    let best = Infinity
    const cx = Math.floor(x / cell)
    const cy = Math.floor(y / cell)
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of grid.get(`${cx + a},${cy + b}`) || []) if (j !== i) best = Math.min(best, Math.hypot(pts[j][0] - x, pts[j][1] - y))
    return best
  })
}

test('the sunflower is Vogel’s: seed n turned n × the golden angle at radius c·√(n + room), seed 0 in the middle', () => {
  assert.ok(Math.abs((GOLDEN * 180) / Math.PI - 137.5077640500378) < 1e-9)
  const a = arrangement('sunflower')
  assert.deepEqual(a.at(0), [0, 0])
  for (const n of [1, 2, 10, 500, 12345]) {
    const [x, y] = a.at(n)
    const r = Math.hypot(x, y)
    const want = 0.6 * Math.sqrt(n + 2.3)
    assert.ok(Math.abs(r - want) < 1e-9, `radius of ${n}`)
    const t = Math.atan2(y, x)
    const diff = Math.abs(Math.atan2(Math.sin(t - n * GOLDEN), Math.cos(t - n * GOLDEN)))
    assert.ok(diff < 1e-6, `angle of ${n}`)
  }
  // equal area: the n-th seed's disc holds n seeds, so the radius² grows linearly
  const r2 = (n) => Math.hypot(...a.at(n)) ** 2
  assert.ok(Math.abs(r2(2000) - r2(1000) - 0.36 * 1000) < 1e-6)
})

test('every arrangement: one seed in the middle, the rest about a tile apart (never crowding)', () => {
  for (const k of KINDS) {
    const a = arrangement(k)
    assert.deepEqual(a.at(0).map((v) => Math.abs(v)), [0, 0], `${k} centre`)
    const d = nearestDistances(a, 20000)
    const min = Math.min(...d)
    assert.ok(min >= 0.9, `${k}: nearest neighbours ${min.toFixed(3)} apart`)
    const sorted = [...d].sort((x, y) => x - y)
    const median = sorted[d.length >> 1]
    assert.ok(median >= 0.95 && median <= 1.25, `${k}: median spacing ${median.toFixed(3)}`)
  }
})

test('the spacing dial scales every arrangement', () => {
  for (const k of KINDS) {
    const a = arrangement(k, { spacing: 1.4 })
    const d = nearestDistances(a, 3000)
    assert.ok(Math.min(...d) >= 0.9 * 1.4, `${k} at 1.4`)
  }
})

test('the honeycomb and the grid number their cells ring by ring, and back', () => {
  for (let n = 0; n < 5000; n++) {
    const [q, r] = hexCell(n)
    assert.equal(hexIndex(q, r), n, `hex ${n}`)
    const [x, y] = gridCell(n)
    assert.equal(gridIndex(x, y), n, `grid ${n}`)
  }
  // ring k of the honeycomb holds 6k, of the grid 8k
  const hexRing = (n) => {
    const [q, r] = hexCell(n)
    return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2
  }
  assert.equal(hexRing(1), 1)
  assert.equal(hexRing(6), 1)
  assert.equal(hexRing(7), 2)
  assert.equal(hexRing(18), 2)
  assert.equal(hexRing(19), 3)
  const gridRing = (n) => Math.max(...gridCell(n).map(Math.abs))
  assert.equal(gridRing(8), 1)
  assert.equal(gridRing(9), 2)
  assert.equal(gridRing(24), 2)
  assert.equal(gridRing(25), 3)
})

test('inRect finds exactly the seeds a brute-force search does, near the middle and far out', () => {
  const rects = [
    [-3, -2, 3, 2],
    [-0.4, -0.4, 0.4, 0.4],
    [2, 1, 9, 6],
    [-12, -3, -4, 8],
    [40, -30, 52, -22],
    [-610, 5, -595, 17],
  ]
  for (const k of KINDS) {
    const a = arrangement(k)
    for (const [x0, y0, x1, y1] of rects) {
      const got = new Set(a.inRect(x0, y0, x1, y1))
      // brute force over every seed out to the rect's far corner
      const rmax = Math.max(Math.hypot(x0, y0), Math.hypot(x1, y0), Math.hypot(x0, y1), Math.hypot(x1, y1)) + 2
      // (every arrangement holds fewer than 4.2 seeds per square tile)
      const limit = Math.ceil(4.2 * rmax * rmax + 50)
      const want = new Set()
      for (let n = 0; n < limit; n++) {
        const [x, y] = a.at(n)
        if (x >= x0 && x <= x1 && y >= y0 && y <= y1) want.add(n)
      }
      assert.deepEqual([...got].sort((p, q) => p - q), [...want].sort((p, q) => p - q), `${k} in [${x0}, ${y0}, ${x1}, ${y1}]`)
    }
  }
})

test('nearest is the seed a brute-force search finds', () => {
  for (const k of KINDS) {
    const a = arrangement(k)
    const probes = [[0, 0], [0.3, -0.2], [2.7, 1.9], [-14.2, 7.7], [33.3, -41.1], [-200.5, 150.25]]
    for (const [x, y] of probes) {
      const n = a.nearest(x, y)
      const [px, py] = a.at(n)
      const got = Math.hypot(px - x, py - y)
      const near = a.inRect(x - 2, y - 2, x + 2, y + 2)
      const best = Math.min(...near.map((m) => Math.hypot(a.at(m)[0] - x, a.at(m)[1] - y)))
      assert.ok(Math.abs(got - best) < 1e-9, `${k} at (${x}, ${y}): ${got} vs ${best}`)
    }
  }
})

test('cover: every point of a rect lies within its ring and angle window', () => {
  const rects = [[1, 1, 3, 2], [-5, 2, -1, 4], [-2, -9, 2, -3], [-4, -0.5, -1, 0.5]]
  for (const [x0, y0, x1, y1] of rects) {
    const [r0, r1, t0, span] = cover(x0, y0, x1, y1)
    for (let i = 0; i <= 10; i++) {
      for (let j = 0; j <= 10; j++) {
        const x = x0 + ((x1 - x0) * i) / 10
        const y = y0 + ((y1 - y0) * j) / 10
        const r = Math.hypot(x, y)
        assert.ok(r >= r0 - 1e-9 && r <= r1 + 1e-9)
        let d = Math.atan2(y, x) - t0
        d -= Math.PI * 2 * Math.floor(d / (Math.PI * 2))
        assert.ok(d <= span, `angle in the window for (${x}, ${y})`)
      }
    }
  }
})

test('the sunflower’s angle dial: off the golden angle the seeds line up in spokes', () => {
  // at 144° (two fifths of a turn), five spokes: every seed at a multiple of 72°
  const a = arrangement('sunflower', { angle: 144 })
  for (let n = 1; n < 50; n++) {
    const [x, y] = a.at(n)
    const t = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 72
    assert.ok(Math.min(t, 72 - t) < 1e-6, `seed ${n} on a spoke`)
  }
  assert.equal(settingsOf('sunflower', { angle: 400 }).angle, 145)
  assert.equal(settingsOf('sunflower').angle, (GOLDEN * 180) / Math.PI)
})

// a collection like his: 23 saved stamps (22 works) and 31 works, some works twice
function collection(saved = 23, works = 31) {
  const items = []
  for (let i = 0; i < saved; i++) items.push({ id: `s${i}`, work: `w${i % 22}` })
  for (let i = 0; i < works; i++) items.push({ id: `w${i}`, work: `w${i}` })
  return items
}

test('the deal: the heart holds every item once, in the list’s order where it can', () => {
  for (const k of KINDS) {
    const a = arrangement(k)
    const items = collection()
    const d = deal(a, items, 6000)
    const heart = new Set()
    for (let n = 0; n < items.length; n++) heart.add(d.itemAt(n))
    assert.equal(heart.size, items.length, `${k}: every item once in the heart`)
    assert.equal(d.itemAt(0), 0, `${k}: the first item in the middle`)
  }
})

test('the deal: no seed beside a copy of itself, nor another print of the same work (first 20,000 of each)', () => {
  for (const k of KINDS) {
    const a = arrangement(k)
    for (const items of [collection(), collection(0, 31), collection(5, 12), collection(23, 31).flatMap((it) => [{ ...it, kind: 'stamp' }, { ...it, id: `${it.id}e`, kind: 'envelope' }])]) {
      const d = deal(a, items, 20000)
      let same = 0
      let twins = 0
      for (const [m, n] of neighbourPairs(a, 20000)) {
        const i = d.itemAt(m)
        const j = d.itemAt(n)
        if (i === j) same++
        else if (items[i].work === items[j].work) twins++
      }
      assert.equal(same, 0, `${k}, ${items.length} items: a stamp beside itself`)
      assert.equal(twins, 0, `${k}, ${items.length} items: two prints of a work side by side`)
    }
  }
})

test('the deal: envelopes of the same look kept apart where they can be', () => {
  const a = arrangement('sunflower')
  const items = collection().map((it, i) => ({ ...it, look: `look${i % 12}` }))
  const d = deal(a, items, 8000)
  let alike = 0
  const pairs = neighbourPairs(a, 8000)
  for (const [m, n] of pairs) if (items[d.itemAt(m)].look === items[d.itemAt(n)].look) alike++
  assert.ok(alike / pairs.length < 0.02, `${((100 * alike) / pairs.length).toFixed(1)}% of neighbours share an envelope`)
})

test('a glyph fits its box', () => {
  for (const k of KINDS) {
    for (const [x, y] of glyph(k, {}, 60, 40, 28)) {
      assert.ok(x >= 0 && x <= 40 && y >= 0 && y <= 28, `${k}: (${x}, ${y})`)
    }
  }
})

// --- masonry ---
const shapes = (n) => Array.from({ length: n }, (_, i) => ({ aspect: [1.25, 0.78, 1.0, 1.32, 0.74, 1.12, 1.4][i % 7] }))
const boxOf = (a, n) => {
  const [x, y] = a.at(n)
  const [w, h] = a.box(n)
  return { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2, n }
}

test('masonry: seeds pair to columns and rows and back; seed 0 in the middle', () => {
  for (let c = -30; c <= 30; c++) for (let i = -30; i <= 30; i++) assert.deepEqual(unpair(pairOf(c, i)), [c, i])
  const a = arrangement('masonry', {}, shapes(35))
  assert.deepEqual(a.at(0).map((v) => Math.abs(v) < 1e-12), [true, true])
})

test('masonry: every stamp at its own shape, in columns a gutter apart, none overlapping', () => {
  const a = arrangement('masonry', {}, shapes(35))
  const bs = []
  for (let c = -12; c <= 12; c++) for (let i = -20; i <= 20; i++) bs.push(boxOf(a, pairOf(c, i)))
  for (const b of bs) {
    const [w, h] = a.box(b.n)
    assert.ok(w >= 1 && h > 0.5 * w)
  }
  let overlaps = 0
  for (let p = 0; p < bs.length; p++) {
    for (let q = p + 1; q < bs.length; q++) {
      const A = bs[p]
      const B = bs[q]
      const ox = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0)
      const oy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0)
      if (ox > -a.gutter + 1e-9 && oy > -a.gutter + 1e-9) overlaps++
    }
  }
  assert.equal(overlaps, 0, 'boxes closer than a gutter')
  // some columns far wider than the narrow ones: their stamps far bigger
  const widths = new Set(bs.map((b) => Math.round((b.x1 - b.x0) * 100) / 100))
  assert.ok(Math.max(...widths) >= 2.5, `widths ${[...widths].join(', ')}`)
})

test('masonry: inRect and nearest are what a brute-force search finds', () => {
  const a = arrangement('masonry', { stagger: 0.7 }, shapes(31))
  const all = []
  for (let c = -40; c <= 40; c++) for (let i = -60; i <= 60; i++) all.push(pairOf(c, i))
  for (const [x0, y0, x1, y1] of [[-3, -2, 3, 2], [4, -9, 11, -1], [-20, 5, -14, 13]]) {
    const got = new Set(a.inRect(x0, y0, x1, y1))
    const want = all.filter((n) => {
      const [x, y] = a.at(n)
      return x >= x0 && x <= x1 && y >= y0 && y <= y1
    })
    assert.deepEqual([...got].sort((p, q) => p - q), want.sort((p, q) => p - q), `in [${x0}, ${y0}, ${x1}, ${y1}]`)
  }
  for (const [x, y] of [[0.2, 0.3], [5.5, -7.1], [-13, 9.4]]) {
    const n = a.nearest(x, y)
    const d = (m) => Math.hypot(a.at(m)[0] - x, a.at(m)[1] - y)
    const best = Math.min(...all.map(d))
    assert.ok(Math.abs(d(n) - best) < 1e-9, `nearest (${x}, ${y})`)
  }
})

test('masonry: a column never stacks a stamp on itself; side by side, the same stamp is rare', () => {
  const a = arrangement('masonry', {}, shapes(35))
  let same = 0
  let pairs = 0
  for (let c = -10; c <= 10; c++) {
    for (let i = -25; i <= 25; i++) {
      const n = pairOf(c, i)
      assert.notEqual(a.itemAt(n), a.itemAt(pairOf(c, i + 1)), `column ${c}, rows ${i}–${i + 1}`)
      // beside it: the next column's stamps that share its height
      const A = boxOf(a, n)
      for (let j = -40; j <= 40; j++) {
        const B = boxOf(a, pairOf(c + 1, j))
        if (Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0) > 0) {
          pairs++
          if (a.itemAt(n) === a.itemAt(B.n)) same++
        }
      }
    }
  }
  assert.ok(same / pairs < 0.01, `${same} of ${pairs}`)
})

