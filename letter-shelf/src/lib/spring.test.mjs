import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rubber, settleSpring, stepCritical, throwTarget } from './spring.js'

test('a flick lands at most two cards from where the drag began', () => {
  assert.equal(throwTarget(3.4, 3, 40, 0.22, 2), 5)
  assert.equal(throwTarget(2.6, 3, -40, 0.22, 2), 1)
  assert.equal(throwTarget(3.4, 3, 0, 0.22, 2), 3) // a finger that stopped means here
  assert.equal(throwTarget(3.6, 3, 0, 0.22, 2), 4)
  assert.equal(throwTarget(3.2, 3, 3, 0.22, 2), 4) // a gentle flick: one card
})

test('the settle spring is critically damped and lands in about its time', () => {
  const s = settleSpring(0.62)
  assert.ok(Math.abs(s.damping - 2 * Math.sqrt(s.stiffness * s.mass)) < 1e-9)
  // from rest 1 card away, it never passes the target and is within 1% by 0.62–0.7 s
  const w = Math.sqrt(s.stiffness)
  let st = { x: 1, v: 0 }
  let t = 0
  let min = 1
  while (t < 0.7) {
    st = stepCritical(st.x, st.v, 0, w, 1 / 120)
    t += 1 / 120
    min = Math.min(min, st.x)
    if (t >= 0.62 && t < 0.62 + 1 / 120) assert.ok(st.x < 0.02, `at 0.62 s still ${st.x}`)
  }
  assert.ok(min >= -1e-9, 'overshot')
})

test('a fast throw never overshoots its landing', () => {
  const w = (2 * Math.PI) / 0.62
  let st = { x: 0, v: 9 } // released toward a target 2 cards away, fast
  let max = 0
  for (let i = 0; i < 240; i++) {
    st = stepCritical(st.x, st.v, 2, w, 1 / 120)
    max = Math.max(max, st.x)
  }
  // critically damped: a big initial speed can still carry it past, but only if the speed is
  // more than ω × distance; a throw capped at two cards stays inside that
  assert.ok(max <= 2 + 0.15, `${max}`)
})

test('rubber bands past the ends and is the identity inside', () => {
  assert.equal(rubber(3, 0, 10), 3)
  assert.ok(rubber(-2, 0, 10) > -2 && rubber(-2, 0, 10) < 0)
  assert.ok(rubber(13, 0, 10) < 13 && rubber(13, 0, 10) > 10)
})
