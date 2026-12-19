import test from 'node:test'
import assert from 'node:assert/strict'
import { Stick, STICK, waterOver } from './stick.js'
import { Sea } from './wave.js'
import { PARAMS } from '../config.js'

const W = 402
const H = 874
const SEA = 124

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const make = (seed = 1) => {
  const s = new Stick({ random: rng(seed) })
  s.place(W, H, SEA)
  return s
}
const run = (s, seconds, water = null) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) s.update(1 / 60, water)
}

test('it lies on the sand below the drawing area, and a touch on it (not beside it) hits it', () => {
  const s = make()
  const { tip, end, h0, h1 } = s.axis
  for (const p of [tip, end]) {
    assert.ok(p.x > 0 && p.x < W && p.y > SEA + 300 && p.y < H - 60, `on the lower beach: ${JSON.stringify(p)}`)
  }
  assert.ok(Math.abs(Math.hypot(end.x - tip.x, end.y - tip.y) - STICK.length) < 1e-6, 'lying flat: full length')
  assert.ok(h0 < 10 && h1 < 12, 'resting on the sand')
  const c = s.center
  assert.ok(s.hit(c.x, c.y))
  assert.ok(s.hit(c.x, c.y + 18), 'with a little slop')
  assert.ok(!s.hit(c.x, c.y - 60))
})

test('a tap picks it up: it lifts and turns in the hand, and is no longer hittable', () => {
  const s = make()
  assert.ok(s.pickUp())
  assert.deepEqual(s.drainEvents(), ['lifted'])
  run(s, 0.6)
  assert.ok(s.held && Math.abs(s.k - 1) < 0.02, `held (k ${s.k})`)
  assert.ok(Math.abs(s.az - STICK.holdAzimuth) < 0.01, 'turned to the way a pencil is held')
  const { h0, h1, tip, end } = s.axis
  assert.ok(h0 > 4 && h1 > 100, `tip hovering (${h0}), butt up in the hand (${h1})`)
  assert.ok(Math.hypot(end.x - tip.x, end.y - tip.y) < STICK.length * 0.85, 'foreshortened, as seen from above')
  const c = s.center
  assert.ok(!s.hit(c.x, c.y), 'touches now draw with it')
})

test('held, the tip rides ahead of the finger, rigidly while drawing', () => {
  const s = make()
  s.pickUp()
  run(s, 0.6)
  s.aim(250, 500)
  run(s, 0.1)
  s.lock()
  const t0 = { ...s.tip }
  assert.ok(Math.abs(Math.hypot(250 - t0.x, 500 - t0.y) - STICK.reach) < 1e-6)
  assert.ok(t0.x < 250 && t0.y < 500, 'up and to the left of the finger')
  const t1 = s.follow(300, 520)
  assert.equal(s.tip.x, t1.x)
  assert.ok(Math.abs(t1.x - t0.x - 50) < 1e-6 && Math.abs(t1.y - t0.y - 20) < 1e-6, 'moves exactly with the finger')
  run(s, 0.05)
  assert.ok(s.axis.h0 < 0.5, 'the tip is in the sand')
  s.release()
  run(s, 0.4)
  assert.ok(s.axis.h0 > 5, 'and lifts off it between strokes')
})

test('near the left edge it turns so the tip stays on screen', () => {
  const s = make()
  s.pickUp()
  run(s, 0.6)
  for (const fx of [40, 20, 8, 0]) {
    s.aim(fx, 500)
    s.lock()
    assert.ok(s.tip.x >= STICK.edge - 1e-6, `finger at ${fx}: tip at ${s.tip.x}`)
  }
})

test('put down, it drops with a small bounce and lies flat again', () => {
  const s = make()
  s.pickUp()
  run(s, 0.6)
  s.drainEvents()
  s.putDown()
  let minK = 1
  let landedAt = null
  for (let i = 0; i < 60; i++) {
    s.update(1 / 60)
    minK = Math.min(minK, s.k)
    if (landedAt === null && s.drainEvents().includes('landed')) landedAt = i
  }
  assert.ok(landedAt !== null && landedAt < 30, `landed (frame ${landedAt})`)
  assert.ok(s.lying && s.k < 0.01)
  const { tip, end } = s.axis
  assert.ok(Math.abs(Math.hypot(end.x - tip.x, end.y - tip.y) - STICK.length) < 0.5)
})

test('dragged by one end it swings round behind the finger; pushed in the middle it just slides', () => {
  const a = make(2)
  const { tip } = a.axis
  const az0 = a.az
  assert.ok(a.dragStart(tip.x + 2, tip.y))
  // pull the tip end straight down a long way
  for (let i = 1; i <= 40; i++) a.dragMove(tip.x + 2, tip.y + i * 4)
  a.dragEnd()
  // the rest of it now trails above the grabbed end
  const ax = a.axis
  assert.ok(ax.end.y < ax.tip.y - STICK.length * 0.3, `trails behind: tip ${ax.tip.y}, butt ${ax.end.y}`)
  assert.ok(Math.abs(a.az - az0) > 0.5)
  assert.ok(a.drainTrail().length > 20, 'it scuffs a track')

  const b = make(3)
  const c = b.center
  const azB = b.az
  b.dragStart(c.x, c.y)
  for (let i = 1; i <= 20; i++) b.dragMove(c.x + i * 2, c.y - i)
  assert.ok(Math.abs(b.az - azB) < 1e-6, 'no turn')
  assert.ok(Math.abs(b.center.x - (c.x + 40)) < 1e-6 && Math.abs(b.center.y - (c.y - 20)) < 1e-6)
})

test('a lying stick stays on the beach however far it is dragged', () => {
  const s = make(4)
  const c = s.center
  s.dragStart(c.x, c.y)
  for (let i = 1; i <= 100; i++) s.dragMove(c.x - i * 12, c.y - i * 12)
  const m = s.center
  assert.ok(m.x >= 24 - 1e-6 && m.y >= SEA + 110 - 1e-6, JSON.stringify(m))
})

test('a full wash floats it a little way and leaves it on the beach, wet; idle laps leave it be', () => {
  const s = make(5)
  const wave = new Sea({ seaY: SEA, height: H, width: W, random: rng(6) })
  const p = { ...PARAMS, idleLaps: 0 }
  const c0 = s.center
  wave.update(1 / 60, p)
  wave.trigger()
  let wetSeen = 0
  for (let i = 0; i < 14 * 60; i++) {
    wave.update(1 / 60, p)
    s.update(1 / 60, waterOver(s, wave))
    wetSeen = Math.max(wetSeen, s.wet)
  }
  const c1 = s.center
  const moved = Math.hypot(c1.x - c0.x, c1.y - c0.y)
  assert.ok(moved > 3 && moved < 160, `moved ${moved.toFixed(1)} pt`)
  assert.ok(c1.y > SEA + 100 && c1.y < H && c1.x > 0 && c1.x < W)
  assert.equal(wetSeen, 1)
  assert.ok(s.wet < 1, 'drying')

  // laps never reach it, and wouldn't move it if they did
  const q = make(7)
  const before = q.center
  q.update(1 / 60, { covered: true, vel: 120, pushing: false })
  run(q, 1, { covered: true, vel: 120, pushing: false })
  assert.deepEqual(q.center, before)
})
