import test from 'node:test'
import assert from 'node:assert/strict'
import { StrokeBuilder, MODE_SEGMENT, MODE_PRESS, MODE_MOUND, SPACING, strokeFromPoints, radiusFor, depthFor } from './strokes.js'
import { PARAMS } from '../config.js'

const P = { ...PARAMS }

test('segments chain end to start and never exceed the spacing', () => {
  const b = new StrokeBuilder()
  b.begin(10, 10, 0, P)
  b.move(200, 10, 0.2, P) // one long jump gets subdivided
  b.move(200, 160, 0.4, P)
  b.end(0.5, P)
  const { prims, ended } = b.drain()
  assert.ok(ended)
  const segs = prims.filter((p) => p.mode === MODE_SEGMENT)
  assert.ok(segs.length > 10)
  const max = radiusFor(P, 1) * SPACING + 1e-6
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]
    assert.ok(Math.hypot(s.x1 - s.x0, s.y1 - s.y0) <= max)
    if (i > 0) {
      assert.ok(Math.abs(s.x0 - segs[i - 1].x1) < 1e-6 && Math.abs(s.y0 - segs[i - 1].y1) < 1e-6)
    }
  }
})

test('a stroke starts with a press and ends with a mound ahead of the finger', () => {
  const b = new StrokeBuilder()
  strokeFromPoints(b, [[0, 0], [0, 100]], P)
  const { prims } = b.drain()
  assert.equal(prims[0].mode, MODE_PRESS)
  const mound = prims[prims.length - 1]
  assert.equal(mound.mode, MODE_MOUND)
  assert.ok(mound.y0 > 100, 'mound sits beyond the end, in the direction of travel')
})

test('the last short bit of travel is still drawn', () => {
  const b = new StrokeBuilder()
  b.begin(0, 0, 0, P)
  b.move(3, 0, 0.05, P) // shorter than one segment
  b.end(0.1, P)
  const segs = b.drain().prims.filter((p) => p.mode === MODE_SEGMENT)
  assert.equal(segs.length, 1)
  assert.equal(segs[0].x1, 3)
})

test('holding still deepens up to a limit', () => {
  const b = new StrokeBuilder()
  b.begin(50, 50, 0, P)
  b.drain()
  let t = 0
  let last = 0
  for (let i = 0; i < 400; i++) {
    t += 1 / 60
    b.tick(t, 1 / 60, P)
  }
  const presses = b.drain().prims.filter((p) => p.mode === MODE_PRESS)
  assert.ok(presses.length > 5)
  for (const p of presses) {
    assert.ok(p.depth >= last)
    last = p.depth
  }
  assert.ok(last <= depthFor(P, 1) * (1 + 0.9 * P.pressDeepen) + 1e-6)
})

test('pressing longer or moving slower draws wider, deeper lines; a quick flick draws thin ones', () => {
  const draw = (speed) => {
    const b = new StrokeBuilder()
    strokeFromPoints(b, [[0, 0], [0, 60], [0, 120], [0, 180], [0, 240], [0, 300]], P, speed)
    const segs = b.drain().prims.filter((p) => p.mode === MODE_SEGMENT)
    const tail = segs.slice(-5)
    return { r: tail.reduce((a, s) => a + s.r, 0) / tail.length, depth: tail.reduce((a, s) => a + s.depth, 0) / tail.length }
  }
  const slow = draw(90)
  const fast = draw(1600)
  assert.ok(slow.r > fast.r * 1.4, `slow ${slow.r} vs fast ${fast.r}`)
  assert.ok(slow.depth > fast.depth * 1.4, `slow ${slow.depth} vs fast ${fast.depth}`)

  // holding still: the dent grows wider over time
  const b = new StrokeBuilder()
  b.begin(50, 50, 0, P)
  const first = b.drain().prims[0].r
  let t = 0
  for (let i = 0; i < 90; i++) {
    t += 1 / 60
    b.tick(t, 1 / 60, P)
  }
  const later = b.drain().prims.filter((p) => p.mode === MODE_PRESS).pop().r
  assert.ok(later > first * 1.3, `dent ${first} -> ${later}`)

  // and with Press → size at 0 the size is just the slider's
  const flat = { ...P, pressSize: 0 }
  const c = new StrokeBuilder()
  strokeFromPoints(c, [[0, 0], [0, 200]], flat, 1600)
  for (const s of c.drain().prims.filter((p) => p.mode === MODE_SEGMENT)) assert.equal(s.r, flat.brushSize / 2)
})
