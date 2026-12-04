import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layoutReading, readingShade, scrollRange } from './scrollFold.js'

const WIN = { top: 120, bottom: 700 }
const H = WIN.bottom - WIN.top
const LONG = 2400
const R = 14
const end = (s) => {
  const len = (s.vb - s.va) * s.k
  return { y: s.y0 + len * Math.cos(s.theta), z: s.z0 + len * Math.sin(s.theta) }
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps

test('a letter that fits the window lies in it flat, centred, unfolded', () => {
  for (const mode of ['plain', 'foot', 'both']) {
    const { strips } = layoutReading(400, 0, WIN, mode, R)
    assert.equal(strips.length, 1)
    const [s] = strips
    assert.deepEqual([s.va, s.vb, s.z0, s.theta, s.k], [0, 400, 0, 0, 1])
    assert.ok(near(s.y0, WIN.top + (H - 400) / 2))
  }
  assert.equal(scrollRange(400, WIN), 0)
})

test('plain: an ordinary scroll, cut off by the window', () => {
  const { strips, clip } = layoutReading(LONG, 300, WIN, 'plain', R)
  assert.equal(strips.length, 1)
  assert.deepEqual([strips[0].va, strips[0].vb, strips[0].y0], [300, 300 + H, WIN.top])
  assert.deepEqual(clip, [WIN.top, WIN.bottom])
  assert.equal(scrollRange(LONG, WIN), LONG - H)
})

test('the sheet is one unbroken piece: every strip starts where the last one ended, in v and in space', () => {
  for (const mode of ['foot', 'both']) {
    for (const u of [0, 1, 37.5, 160, 900, LONG - H - 3, LONG - H]) {
      const { strips } = layoutReading(LONG, u, WIN, mode, R)
      for (let i = 1; i < strips.length; i++) {
        const a = strips[i - 1]
        const b = strips[i]
        assert.ok(near(a.vb, b.va), `${mode} u=${u}: v gap at ${a.vb}`)
        const e = end(a)
        assert.ok(near(e.y, b.y0, 1e-4) && near(e.z, b.z0, 1e-4), `${mode} u=${u}: strip ${i} starts away from the last`)
        assert.ok(b.k > 0.99 && b.k <= 1 + 1e-9, 'a strip is never stretched, only a chord of its arc')
      }
      assert.ok(strips[0].va >= 0 && strips.at(-1).vb <= LONG)
    }
  }
})

test('the window shows the sheet flat and moves it 1:1 with the scroll', () => {
  for (const mode of ['foot', 'both']) {
    for (const u of [0, 250, 1111]) {
      const flat = layoutReading(LONG, u, WIN, mode, R).strips.filter((s) => s.theta === 0 && s.z0 === 0)
      assert.equal(flat.length, 1)
      const [s] = flat
      // v = u sits at the window's top; v = u + H at its foot
      const yAt = (v) => s.y0 + (v - s.va)
      assert.ok(near(yAt(u), WIN.top) && near(yAt(u + H), WIN.bottom), `${mode} u=${u}`)
      assert.ok(s.vb >= u + H - 1e-9)
    }
  }
})

test('the folds: the next lines wait round the foot, what has been read goes round the top (both) or slides off (foot)', () => {
  const u = 600
  const both = layoutReading(LONG, u, WIN, 'both', R).strips
  const foot = layoutReading(LONG, u, WIN, 'foot', R).strips
  for (const strips of [both, foot]) {
    const under = strips.filter((s) => s.va >= u + H - 1e-9)
    assert.ok(under.length > 1, 'the foot fold is there')
    assert.ok(near(under[0].va, u + H) && near(under.at(-1).vb, u + H + Math.PI * R, 1e-6))
    const e = end(under.at(-1))
    // round the half-turn: back under the window's foot, 2r behind it
    assert.ok(near(e.y, WIN.bottom, 1e-6) && near(e.z, -2 * R, 1e-6))
    const lowest = Math.max(...under.map((s) => Math.max(s.y0, end(s).y)))
    assert.ok(lowest <= WIN.bottom + R + 1e-9 && lowest > WIN.bottom + R * 0.97)
  }
  const over = both.filter((s) => s.vb <= u + 1e-9)
  assert.ok(over.length > 1 && near(over[0].va, u - Math.PI * R))
  assert.ok(near(over[0].y0, WIN.top, 1e-6) && near(over[0].z0, -2 * R, 1e-6), 'the read part goes behind the window')
  const flatTop = foot.find((s) => s.theta === 0)
  assert.ok(near(flatTop.va, u - WIN.top) && near(flatTop.y0, 0), 'foot: the read part runs off the top of the screen')
})

test('at the ends there is nothing to fold: nothing read at the start, nothing left at the end', () => {
  const start = layoutReading(LONG, 0, WIN, 'both', R).strips
  assert.ok(start.every((s) => s.va >= 0) && near(start[0].va, 0) && start[0].theta === 0)
  const last = layoutReading(LONG, LONG - H, WIN, 'both', R).strips
  assert.ok(near(last.at(-1).vb, LONG) && last.at(-1).theta === 0, 'the letter ends at the window’s foot')
})

test('the light: the foot fold in its own shade, the panels it was folded in still turned a little, turn and turn about', () => {
  const light = { tilt: 38, ambient: 0.5, memory: 5, memoryWidth: 44 }
  const u = 500
  const { strips } = layoutReading(LONG, u, WIN, 'both', R)
  const { pos, val } = readingShade(strips, LONG, light, 160)
  assert.equal(pos[0], 0)
  assert.equal(pos.at(-1), 1)
  for (let i = 1; i < pos.length; i++) assert.ok(pos[i] > pos[i - 1], 'stops in order')
  assert.ok(val.every((b) => b > 0.3 && b <= 1.05))
  const at = (v) => {
    const p = v / LONG
    let best = 0
    for (let i = 0; i < pos.length; i++) if (Math.abs(pos[i] - p) < Math.abs(pos[best] - p)) best = i
    return val[best]
  }
  // the bottom of the foot fold faces down, away from a light above
  assert.ok(at(u + H + (Math.PI / 2) * R) < 0.9)
  // in the window, the panels' middles: one tone, then the next a few percent darker, and back
  const mids = [3, 4, 5, 6].map((k) => at(160 * k + 80))
  assert.ok(Math.abs(mids[0] - mids[2]) < 0.004 && Math.abs(mids[1] - mids[3]) < 0.004, mids.join(' '))
  assert.ok(Math.abs(mids[0] - mids[1]) > 0.015 && Math.abs(mids[0] - mids[1]) < 0.08, mids.join(' '))
  // and each crease a fine line: a valley's darker than either side of it, a ridge's lighter
  const valley = 160 * 5
  const ridge = 160 * 4
  assert.ok(at(valley) < Math.min(at(valley - 3), at(valley + 3)))
  assert.ok(at(ridge) > Math.max(at(ridge - 3), at(ridge + 3)))
  // with no memory, the flat window is evenly lit but for the creases' lines
  const flat = readingShade(strips, LONG, { ...light, memory: 0 }, 160)
  const between = flat.pos.map((p, i) => [p * LONG, flat.val[i]]).filter(([v]) => v > u + 10 && v < u + H - 10 && Math.abs(((v + 80) % 160) - 80) > 3)
  assert.ok(between.every(([, b]) => Math.abs(b - 1) < 1e-9))
})
