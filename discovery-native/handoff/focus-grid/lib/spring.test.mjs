import { test } from 'node:test'
import assert from 'node:assert/strict'
import { omegaFor, springAtRest, stepSpring } from './spring.js'

test('stepping is exact: many small frames land where one big one does', () => {
  const a = { x: 0, v: 3 }
  const b = { x: 0, v: 3 }
  for (let i = 0; i < 60; i++) stepSpring(a, 1, 10, 1 / 120)
  stepSpring(b, 1, 10, 0.5)
  assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.v - b.v) < 1e-9)
})

test('a glide (omega 2 / throwSec, aimed where the throw coasts) only slows into its target', () => {
  const T = 0.2
  const v0 = 8 // tiles/s
  const target = v0 * T // where it coasts to
  const s = { x: 0, v: v0 }
  let speed = v0
  for (let i = 0; i < 240; i++) {
    stepSpring(s, target, 2 / T, 1 / 120)
    assert.ok(s.x <= target + 1e-12, 'never overshoots')
    assert.ok(s.v <= speed + 1e-12, 'never speeds up')
    speed = s.v
  }
  assert.ok(springAtRest(s, target, 0.001))
})

test('omegaFor settles a move within the time asked', () => {
  const s = { x: 0, v: 0 }
  const w = omegaFor(0.4)
  for (let i = 0; i < 48; i++) stepSpring(s, 1, w, 0.4 / 48)
  assert.ok(Math.abs(s.x - 1) < 0.006, `${s.x}`)
})
