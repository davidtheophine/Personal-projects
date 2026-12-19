import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Bubbles } from './bubbles.js'
import { Drops } from './drops.js'
import { makeRng } from './rng.js'
import { innerRadius, profileOf } from '../profile.js'

test('bubbles rise in strings, stay inside the glass and under the surface', () => {
  const rng = makeRng(2)
  const b = new Bubbles({ kind: 'longneck', max: 64, rng })
  const p = profileOf('longneck')
  const surf = { n: [0, 1, 0], d: 150 }
  let seen = 0
  for (let i = 0; i < 600; i++) {
    b.step(1 / 60, surf, { fizz: 0.8, size: 1, boost: i > 300 ? 1 : 0 })
    for (let k = 0; k < b.max; k++) {
      const r = b.data[k * 4 + 3]
      if (r <= 0) continue
      seen++
      const x = b.data[k * 4]
      const y = b.data[k * 4 + 1]
      const z = b.data[k * 4 + 2]
      assert.ok(y <= surf.d, 'under the surface')
      assert.ok(Math.hypot(x, z) <= innerRadius(p, y) + 1e-3, 'inside the glass')
      assert.ok(r < 1.2, 'stays bubble-sized')
    }
  }
  assert.ok(seen > 1000, 'there are bubbles')
  assert.ok(b.count <= 64)
})

test('bubbles pop at once when the beer moves away from them', () => {
  const b = new Bubbles({ kind: 'longneck', max: 64, rng: makeRng(4) })
  for (let i = 0; i < 120; i++) b.step(1 / 60, { n: [0, 1, 0], d: 150 }, { fizz: 1 })
  assert.ok(b.count > 5)
  b.step(1 / 60, { n: [0, -1, 0], d: -230 }, { fizz: 0 }) // inverted: the old bubbles are now in air
  assert.equal(b.count, 0)
})

test('big drops slide down with gravity and stay on the glass', () => {
  const d = new Drops({ kind: 'longneck', max: 32, rng: makeRng(6) })
  d.reset(32, true)
  const start = d.state.map((s) => s.y)
  for (let i = 0; i < 20 * 60; i++) d.step(1 / 60, [0, -9.81, 0])
  let lower = 0
  for (let i = 0; i < 32; i++) {
    const s = d.state[i]
    assert.ok(s.y >= 0 && s.y <= profileOf('longneck').glassTop, 'on the glass')
    if (s.y < start[i] - 1 || s.wait > 0) lower++
  }
  assert.ok(lower > 6, `${lower} drops ran down`)
})
