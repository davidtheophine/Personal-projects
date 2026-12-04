import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LENS, fishInverse, fishRadius, fishScale, lensAt, lensWeight, omegaFor, project, pushAt, settleZoom, stepSpring, stretchZoom, throwTarget, unproject, unstretchZoom } from './lens.js'

const view = { cx: 550, cy: 424 }

test('the lens: the middle item biggest, sizes falling off smoothly, spacing never folding over', () => {
  const L = lensAt(LENS, 1)
  assert.equal(fishScale(0, L.falloff, L.size), 1)
  let prevR = -1
  let prevS = 2
  for (let d = 0; d <= 30; d += 0.05) {
    const r = fishRadius(d, L.falloff, L.pos)
    const s = fishScale(d, L.falloff, L.size)
    assert.ok(r > prevR, `radius grows at ${d}`)
    assert.ok(s <= prevS + 1e-12, `size shrinks at ${d}`)
    assert.ok(Math.abs(fishInverse(r, L.falloff, L.pos) - d) < 1e-6, `inverse at ${d}`)
    prevR = r
    prevS = s
  }
})

test('the lens holds at every zoom (the focus the biggest; zoomed out the rest grow back to their spacing), and off it lies flat', () => {
  // zoomed out, the far ones are as big as their spacing (a packed pattern, not confetti)
  const out = lensAt(LENS, 0.5)
  assert.equal(out.size, out.pos)
  assert.ok(lensAt(LENS, 1).size < out.pos)
  for (const zoom of [0.5, 1, 1.8]) {
    const L = lensAt(LENS, zoom)
    assert.equal(project(0, 0, L, 300, 1, view).scale, 1)
    assert.ok(project(1, 0, L, 300, 1, view).scale < (zoom >= 1 ? 0.6 : 0.7), `the next is much smaller at ${zoom}×`)
  }
  const off = lensAt(LENS, 1, false)
  for (const [dx, dy] of [[0.5, 0], [3, -2], [-7, 4]]) {
    const p = project(dx, dy, off, 100, 1, view)
    assert.ok(Math.abs(p.x - dx * 100) < 1e-9 && Math.abs(p.y - dy * 100) < 1e-9)
    assert.equal(p.scale, 1)
  }
})

test('the items round the focus make way for it: pushed out by its room, the focus not at all', () => {
  const L = lensAt(LENS, 1)
  assert.equal(pushAt(0, L.falloff, 80), 0)
  assert.ok(pushAt(1, L.falloff, 80) > 60 && pushAt(1, L.falloff, 80) < 80)
  assert.ok(Math.abs(pushAt(30, L.falloff, 80) - 80) < 0.01)
  const near = project(1, 0, L, 300, 1, view, 80).x
  const plain = project(1, 0, L, 300, 1, view, 0).x
  assert.ok(near - plain > 60)
  assert.ok(lensWeight(0, 0.8) === 1 && lensWeight(0.8, 0.8) === 0.5)
})

test('unproject undoes project, with the plane stretched for envelopes too', () => {
  for (const zoom of [1, 0.6, 1.8]) {
    const L = lensAt(LENS, zoom)
    for (const stretch of [1, 1.5, 2]) {
      for (const [dx, dy] of [[0, 0], [0.4, 0.1], [1.7, -2.2], [-3.1, 0.8]]) {
        const room = 60 * (1 - zoom ** 0.4)
        const p = project(dx, dy, L, 300 * zoom, stretch, view, room)
        const [ux, uy] = unproject(p.x, p.y, L, 300 * zoom, stretch, room)
        assert.ok(Math.abs(ux - dx) < 1e-6 && Math.abs(uy - dy) < 1e-6, `${zoom} ${stretch} (${dx}, ${dy}) → (${ux}, ${uy})`)
      }
    }
  }
})

test('the glide only ever slows into its target, and lands', () => {
  const s = { x: 0, v: 40 }
  const target = throwTarget(0, 40) + 0.3
  let prevGap = Infinity
  for (let t = 0; t < 3; t += 1 / 60) {
    stepSpring(s, target, 2 / 0.2, 1 / 60)
    assert.ok(s.x <= target + 1e-9, 'no overshoot')
    const gap = target - s.x
    if (t > 0.1) assert.ok(gap <= prevGap + 1e-9, 'never speeds back up')
    prevGap = gap
  }
  assert.ok(Math.abs(s.x - target) < 1e-6)
  // a 0.4 s move is within 0.5% by then
  const m = { x: 0, v: 0 }
  for (let t = 0; t < 0.4; t += 1 / 120) stepSpring(m, 1, omegaFor(0.4), 1 / 120)
  assert.ok(Math.abs(m.x - 1) < 0.006)
})

test('zoom: a rubber band past the ends, a detent at 1×', () => {
  assert.equal(stretchZoom(1.5, 0.12, 2, 0.35), 1.5)
  const over = stretchZoom(4, 0.12, 2, 0.35)
  assert.ok(over > 2 && over < 4)
  assert.ok(Math.abs(unstretchZoom(over, 0.12, 2, 0.35) - 4) < 1e-9)
  assert.equal(settleZoom(1.07, 0.12, 2, 0.1), 1)
  assert.equal(settleZoom(3, 0.12, 2, 0.1), 2)
  assert.equal(settleZoom(0.5, 0.12, 2, 0.1), 0.5)
})
