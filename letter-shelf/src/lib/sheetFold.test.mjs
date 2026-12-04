import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PANEL, foldOpens, layoutSheetView, sheetCreases, sheetShade, sheetWindow } from './sheetFold.js'

const LONG = 2400
const end = (s) => {
  const len = (s.vb - s.va) * s.k
  return { y: s.y0 + len * Math.cos(s.theta), z: s.z0 + len * Math.sin(s.theta) }
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps
const folded = (f, K = 5) => ({ u: 0, opens: foldOpens(f, K), soft: 5 })

// does the cross-section cross itself? (segments that aren't neighbours, properly crossing)
function crossings(strips) {
  const seg = strips.map((s) => [{ y: s.y0, z: s.z0 }, end(s)])
  const orient = (a, b, c) => (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y)
  let n = 0
  for (let i = 0; i < seg.length; i++) {
    for (let j = i + 2; j < seg.length; j++) {
      const [p, q] = seg[i]
      const [r, s] = seg[j]
      if (orient(p, q, r) * orient(p, q, s) < -1e-9 && orient(r, s, p) * orient(r, s, q) < -1e-9) n++
    }
  }
  return n
}

test('the window folds five panels of a long letter, all of a short one, onto its middle', () => {
  assert.deepEqual(sheetWindow(LONG), { panels: 5, height: 5 * PANEL, anchor: 2 })
  assert.deepEqual(sheetWindow(480), { panels: 3, height: 480, anchor: 0 })
  assert.deepEqual(sheetWindow(640), { panels: 4, height: 640, anchor: 2 })
  assert.deepEqual(sheetWindow(320), { panels: 2, height: 320, anchor: 0 })
})

test('an accordion: the creases turn and turn about, the one above the middle toward you', () => {
  assert.deepEqual(sheetCreases(5, foldOpens(1, 5), 5).map((c) => c.sign), [-1, 1, -1, 1])
  // a short sheet folds onto its top panel: its first crease takes the rest away behind it
  assert.deepEqual(sheetCreases(3, foldOpens(1, 3), 5).map((c) => c.sign), [-1, 1])
})

test('open, it is one flat page; scrolled, it slides up and folds back at the top over a soft roll, what was read wrapped round behind', () => {
  const top = layoutSheetView(LONG, { u: 0, opens: [1, 1, 1, 1] }).strips
  assert.equal(top.length, 1)
  assert.deepEqual([top[0].va, top[0].y0, top[0].z0, top[0].theta, top[0].k], [0, 0, 0, 0, 1])
  for (const u of [30, 80, 159, 161, 300, 480, 1100]) {
    for (const curl of [0, 1, -1]) {
      const { strips } = layoutSheetView(LONG, { u, opens: [1, 1, 1, 1], curl })
      // one piece of paper: every strip starts where the last one ended
      for (let i = 1; i < strips.length; i++) {
        const e = end(strips[i - 1])
        assert.ok(near(e.y, strips[i].y0, 1e-6) && near(e.z, strips[i].z0, 1e-6), `u=${u} curl=${curl}: strip ${i} starts away from the last`)
      }
      // the page slides as a whole, flat
      const page = strips.at(-1)
      assert.ok(page.theta === 0 && page.z0 === 0 && near(page.y0, page.va - u), `u=${u}: the page`)
      // it folds back, never forward of the page, and hardly rises above the window's top
      for (const st of strips) {
        const e = end(st)
        assert.ok(Math.max(st.z0, e.z) < 1e-6, `u=${u} curl=${curl}: forward of the page`)
        assert.ok(Math.min(st.y0, e.y) > -0.12 * PANEL, `u=${u} curl=${curl}: up to ${Math.min(st.y0, e.y).toFixed(1)}`)
      }
      assert.equal(crossings(strips), 0, `u=${u} curl=${curl}: through itself`)
    }
  }
  // past the first panel, the page's top is a roll: the paper above it lies round behind
  const { strips } = layoutSheetView(LONG, { u: 200, opens: [1, 1, 1, 1] })
  assert.ok(strips[0].z0 < -10, `the panel read before, behind: ${strips[0].z0.toFixed(1)}`)
  // a short letter's page ends with the letter
  const short = layoutSheetView(480, { u: 0, opens: [1, 1] }).strips[0]
  assert.ok(near(short.vb, 480))
})

test('folding, paper bends: its creases round, its panels bowing, flat again once shut', () => {
  const mid = layoutSheetView(LONG, folded(0.45)).strips
  const turns = mid.filter((st) => st.vb <= 2 * PANEL - 30 && st.va >= 30).map((st) => st.theta)
  assert.ok(Math.max(...turns) - Math.min(...turns) > 0.05, 'the top panels bow as they fold')
  // pressed shut, the packet is flat again: every panel square to the page
  const shut = layoutSheetView(LONG, folded(1)).strips.filter((st) => st.vb - st.va > 15 && st.vb <= 5 * PANEL)
  for (const st of shut) assert.ok(Math.abs(Math.sin(st.theta)) < 1e-6, `${st.va.toFixed(0)}: ${st.theta.toFixed(3)}`)
  // and more flex bows them more
  const flexed = layoutSheetView(LONG, { ...folded(0.45), flex: 1 }).strips.filter((st) => st.vb <= 2 * PANEL - 30 && st.va >= 30).map((st) => st.theta)
  assert.ok(Math.max(...flexed) - Math.min(...flexed) > Math.max(...turns) - Math.min(...turns))
})

test('folding, the sheet is one piece: every strip starts where the last one ended', () => {
  for (const f of [0.001, 0.2, 0.5, 0.83, 1]) {
    const { strips } = layoutSheetView(LONG, folded(f))
    for (let i = 1; i < strips.length; i++) {
      const e = end(strips[i - 1])
      assert.ok(near(strips[i - 1].vb, strips[i].va), 'no gap in v')
      assert.ok(near(e.y, strips[i].y0, 1e-6) && near(e.z, strips[i].z0, 1e-6), `f=${f}: strip ${i} starts away from the last`)
    }
  }
})

test('the middle panel never moves: it lies where it lies open, the rest folding onto it', () => {
  for (const f of [0, 0.3, 0.7, 1]) {
    const { strips } = layoutSheetView(LONG, folded(f))
    const mid = strips.find((s) => s.va <= 2.5 * PANEL && s.vb >= 2.5 * PANEL)
    const y = mid.y0 + (2.5 * PANEL - mid.va) * mid.k * Math.cos(mid.theta)
    assert.ok(near(y, 2.5 * PANEL, 1e-6) && near(mid.z0, 0, 1e-6) && near(mid.theta, 0, 1e-9), `f=${f}`)
  }
})

test('it folds into the middle from both ends: the top coming down in front, the bottom up behind', () => {
  const { strips } = layoutSheetView(LONG, folded(0.5))
  const top = strips[0]
  assert.ok(top.y0 > 60 && top.z0 > 40, `top edge: ${top.y0.toFixed(0)}, ${top.z0.toFixed(0)}`)
  const foot = end(strips.filter((s) => s.vb <= 800 + 1e-9).at(-1))
  assert.ok(foot.y < 740 && foot.z < -40, `foot: ${foot.y.toFixed(0)}, ${foot.z.toFixed(0)}`)
})

test('folded, it is a packet one panel tall in the middle, a few papers thick, its letterhead in front', () => {
  const { strips } = layoutSheetView(LONG, folded(1))
  const window = strips.filter((s) => s.vb <= 800 + 1e-9)
  const ys = window.flatMap((s) => [s.y0, end(s).y])
  const zs = window.flatMap((s) => [s.z0, end(s).z])
  assert.ok(Math.min(...ys) > 2 * PANEL - 4 && Math.max(...ys) < 3 * PANEL + 4, `a panel tall: ${Math.min(...ys).toFixed(1)}–${Math.max(...ys).toFixed(1)}`)
  assert.ok(Math.max(...zs) - Math.min(...zs) < 6, `thin: ${(Math.max(...zs) - Math.min(...zs)).toFixed(2)} pt`)
  const mid = (s) => (s.z0 + end(s).z) / 2
  const front = window.filter((s) => s.vb - s.va > 20).sort((a, b) => mid(b) - mid(a))[0]
  assert.ok(front.va < 1 && front.vb <= PANEL, `the top panel is outermost (${front.va.toFixed(0)}–${front.vb.toFixed(0)})`)
  assert.ok(near(Math.cos(front.theta), 1, 1e-6), 'facing you')
})

test('however many panels, folded, the outermost layer is the top panel, its front (the header) toward you', () => {
  for (const K of [5, 4, 3, 2]) {
    const L = K === 5 ? LONG : K * PANEL
    const { strips } = layoutSheetView(L, folded(1, K))
    const window = strips.filter((s) => s.vb <= K * PANEL + 1e-9 && s.vb - s.va > 20)
    const mid = (s) => s.z0 + 0.5 * (s.vb - s.va) * s.k * Math.sin(s.theta)
    const front = window.sort((a, b) => mid(b) - mid(a))[0]
    assert.ok(front.va < 1 && front.vb <= PANEL + 1e-6, `K=${K}: the outermost is ${front.va.toFixed(0)}–${front.vb.toFixed(0)}`)
    assert.ok(Math.cos(front.theta) > 0.99, `K=${K}: facing you`)
  }
})

test('it never folds through itself, at any moment, however many panels', () => {
  for (const K of [5, 4, 3, 2]) {
    const L = K === 5 ? LONG : K * PANEL
    for (let i = 0; i <= 200; i++) {
      const f = i / 200
      const { strips } = layoutSheetView(L, folded(f, K))
      assert.equal(crossings(strips.filter((s) => s.vb <= K * PANEL + 1e-9)), 0, `K=${K} f=${f.toFixed(3)}`)
    }
  }
})

test('the light: the inside of each closing fold sits in its own shadow, on the side the fold closes', () => {
  const light = { tilt: 38, ambient: 0.5, creaseShadow: 0.32 }
  const plain = { ...light, creaseShadow: 0 }
  const half = layoutSheetView(LONG, folded(0.5))
  const at = (st, v) => {
    const p = v / LONG
    let best = 0
    for (let i = 0; i < st.pos.length; i++) if (Math.abs(st.pos[i] - p) < Math.abs(st.pos[best] - p)) best = i
    return st.val[best]
  }
  const shadow = (side, v) => at(sheetShade(half, LONG, side, plain), v) - at(sheetShade(half, LONG, side, light), v)
  // crease 2 (above the middle) brings the letter's faces together: its front darkens, its back
  // doesn't; crease 3 (below) brings the backs together, the other way round
  assert.ok(shadow(1, 320) > 0.05 && Math.abs(shadow(-1, 320)) < 1e-9, `crease 2: ${shadow(1, 320).toFixed(3)} / ${shadow(-1, 320).toFixed(3)}`)
  assert.ok(shadow(-1, 480) > 0.05 && Math.abs(shadow(1, 480)) < 1e-9, `crease 3: ${shadow(-1, 480).toFixed(3)} / ${shadow(1, 480).toFixed(3)}`)
  const front = sheetShade(half, LONG, 1, light)
  for (let i = 1; i < front.pos.length; i++) assert.ok(front.pos[i] > front.pos[i - 1])
  assert.equal(front.pos[0], 0)
  assert.equal(front.pos.at(-1), 1)
})
