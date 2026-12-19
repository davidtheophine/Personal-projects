import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Slosh, MODES } from './slosh.js'
import { makeRng } from './rng.js'

const still = { gravity: [0, -9.81, 0], accel: [0, 0, 0], omegaZ: 0, alphaZ: 0 }

test('rests level under gravity, whatever the tilt', () => {
  for (const g of [[0, -9.81, 0], [9.81, 0, 0], [0, 0, -9.81], [5, -8, 2]]) {
    const s = new Slosh({ kind: 'longneck', fill: 0.7, rng: makeRng(1) })
    const gl = Math.hypot(...g)
    s.reset([-g[0] / gl, -g[1] / gl, -g[2] / gl])
    for (let i = 0; i < 240; i++) s.step(1 / 240, { ...still, gravity: g })
    const up = g.map((v) => -v / gl)
    const dotUp = s.n[0] * up[0] + s.n[1] * up[1] + s.n[2] * up[2]
    assert.ok(dotUp > 0.9999, `level: ${dotUp}`)
    assert.ok(s.agitation < 0.01)
  }
})

test('stays finite and bounded through a minute of rough input', () => {
  const rng = makeRng(42)
  const s = new Slosh({ kind: 'longneck', fill: 0.72, rng })
  s.reset([0, 1, 0])
  let maxA = 0
  for (let i = 0; i < 60 * 240; i++) {
    const t = i / 240
    const inp = {
      gravity: [9.81 * Math.sin(t * 1.3), -9.81 * Math.cos(t * 1.3), 2 * Math.sin(t * 0.7)],
      accel: [(rng() - 0.5) * 6, (rng() - 0.5) * 6, (rng() - 0.5) * 6],
      omegaZ: 6 * Math.sin(t * 2.1),
      alphaZ: 12.6 * Math.cos(t * 2.1),
    }
    s.step(1 / 240, inp)
    for (const v of [...s.n, s.d, ...s.a, s.foam, s.ripple]) assert.ok(Number.isFinite(v), `finite at ${t}`)
    assert.ok(Math.abs(Math.hypot(...s.n) - 1) < 1e-6)
    for (const a of s.a) maxA = Math.max(maxA, Math.abs(a))
  }
  assert.ok(maxA < 40, `modes stay physical: ${maxA} mm`)
})

test('settles after a disturbance', () => {
  const s = new Slosh({ kind: 'longneck', fill: 0.72, rng: makeRng(3) })
  s.reset([0, 1, 0])
  s.shake(1)
  for (let i = 0; i < 8 * 240; i++) s.step(1 / 240, still)
  assert.ok(s.agitation < 0.02, `agitation ${s.agitation}`)
  assert.ok(Math.abs(s.n[1] - 1) < 0.001)
})

test("the bulk sloshes at a real bottle's first-mode frequency", () => {
  // upright: free oscillation of the surface tilt, compared with ω² = g·k·tanh(k·h)
  const s = new Slosh({ kind: 'longneck', fill: 0.6, rng: makeRng(5) })
  s.damping = 0.02
  s.reset([0, 1, 0])
  s.nv = [0.6, 0, 0]
  const xs = []
  for (let i = 0; i < 3 * 240; i++) {
    s.step(1 / 240, still)
    xs.push(s.n[0])
  }
  const zc = []
  for (let i = 1; i < xs.length; i++) if (xs[i - 1] < 0 && xs[i] >= 0) zc.push(i / 240)
  assert.ok(zc.length >= 3, 'oscillates')
  const period = (zc[zc.length - 1] - zc[0]) / (zc.length - 1)
  const L = s.foot[1] * 0.001
  const k = Math.PI / L
  const h = s.meanDepth * 0.001
  const expected = (2 * Math.PI) / Math.sqrt(9.81 * k * Math.tanh(k * h))
  assert.ok(Math.abs(period / expected - 1) < 0.05, `period ${period.toFixed(3)} vs ${expected.toFixed(3)} s`)
})

test('spinning the bottle pushes the beer toward its ends (the U-shaped mode grows)', () => {
  const s = new Slosh({ kind: 'longneck', fill: 0.72, rng: makeRng(9) })
  // phone flat: gravity into the screen, so the spin is about gravity's axis
  s.reset([0, 0, 1])
  for (let i = 0; i < 240; i++) s.step(1 / 240, { gravity: [0, 0, -9.81], accel: [0, 0, 0], omegaZ: 12, alphaZ: 0 })
  const u = MODES.findIndex(([n, m]) => n === 2 && m === 0)
  assert.ok(Math.abs(s.a[u]) > 0.3, `U mode ${s.a[u]} mm`)
})

test('the surface never overturns past the lean limit', () => {
  const s = new Slosh({ kind: 'longneck', fill: 0.72, rng: makeRng(11) })
  s.reset([0, 1, 0])
  let minDot = 1
  for (let i = 0; i < 2 * 240; i++) {
    s.step(1 / 240, { gravity: [0, -9.81, 0], accel: [25 * Math.sin(i / 20), 0, 0], omegaZ: 0, alphaZ: 0 })
    minDot = Math.min(minDot, s.n[1])
  }
  assert.ok(minDot > Math.cos((49 * Math.PI) / 180), `min cos ${minDot}`)
})

test('a pour: the live level rises with the fill, and lands on the table at the end', () => {
  const s = new Slosh({ kind: 'longneck', fill: 0.72, rng: () => 0.5 })
  s.reset([0, 1, 0])
  const ds = []
  for (const f of [0.02, 0.1, 0.25, 0.45, 0.6, 0.72]) {
    s.setLiveFill(f)
    s.updatePlane(true)
    ds.push(s.d)
  }
  for (let i = 1; i < ds.length; i++) assert.ok(ds[i] > ds[i - 1], `level fell at ${i}: ${ds}`)
  const live = ds[ds.length - 1]
  s.setLiveFill(null)
  s.updatePlane(true)
  assert.ok(Math.abs(s.d - live) < 1.5, `live ${live} vs table ${s.d} (mm)`)
  // tilted too: the solve holds the volume at any lean
  s.reset([Math.sin(0.6), Math.cos(0.6), 0])
  s.setLiveFill(0.5)
  s.updatePlane(true)
  assert.ok(Number.isFinite(s.d))
})
