// The whole chain, as it runs on the phone: a hand motion in the world -> CoreMotion's gyro and
// gravity at 60 Hz, and CoreLocation's heading (120 ms late, in whole degrees, only when it moved a
// degree) -> the turn tracker and the fusion (heading.js) -> each frame, the needle's target and
// carry (format.js) -> the needle (engine physics). Then the question David asked (2026-12-16):
// does the bottle keep pointing at the bar while the phone turns? Measured in the world, with no
// code shared with what it checks (poses.testkit.mjs).
//
// Before this, at 90°/s the bottle trailed ~40° behind a turn and took 0.6 s to catch up, and a
// turn of the phone in your hand left it off for good (by the whole turn when upright).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHeadingFusion, createTurnTracker, screenAzimuth } from './heading.js'
import { needleTarget, turnCarry } from '../phone/format.js'
import { Needle } from '../engine/physics/needle.js'
import { pose, gravityOf, iosHeading, needleWorld, omegaBetween, wrap180 } from './poses.testkit.mjs'

const HZ = 60

// `bias(t)`: what the compass gets wrong, degrees (a recalibration, interference)
function simulate(path, seconds, { bar = 40, lag = 0.12, bias = () => 0 } = {}) {
  const tracker = createTurnTracker()
  const fusion = createHeadingFusion()
  const needle = new Needle()
  let prev = path(0)
  let compass = null
  let lastTurn = null
  const out = []
  for (let i = 0; i <= seconds * HZ; i++) {
    const t = i / HZ
    const R = path(t)
    const rate = i === 0 ? [0, 0, 0] : omegaBetween(prev, R, 1 / HZ)
    const gravity = gravityOf(R)
    const turn = tracker.push(rate, gravity, 1 / HZ)
    const c = Math.round(iosHeading(path(Math.max(0, t - lag))) + bias(t))
    if (compass == null || Math.abs(wrap180(c - compass)) >= 1) compass = c
    const heading = fusion.update({ t, turn, absolute: screenAzimuth({ heading: compass, gravity }), spin: Math.hypot(...rate) })
    const target = needleTarget(bar, heading)
    const carry = turnCarry(lastTurn, fusion.turn)
    lastTurn = fusion.turn
    if (i === 0) needle.snap(target)
    else {
      needle.setTarget(target, carry)
      for (let k = 0; k < 240 / HZ; k++) needle.step(1 / 240)
    }
    out.push({ t, err: wrap180(needleWorld(R, needle.angle) - bar) })
    prev = R
  }
  return out
}
const worst = (run) => Math.max(...run.map((s) => Math.abs(s.err)))
// a turn eased in and out, as a hand does it
const ease = (t, t0, secs) => {
  const x = Math.min(1, Math.max(0, (t - t0) / secs))
  return x * x * (3 - 2 * x)
}

test('turning round on the spot, phone held in front of you: the bottle holds on to the bar', () => {
  for (const [tilt, by, secs] of [[50, 90, 1], [50, -90, 0.6], [30, 180, 1.5], [70, 120, 0.8]]) {
    const run = simulate((t) => pose(10 + by * ease(t, 0.5, secs), tilt, 0), 4)
    assert.ok(worst(run) < 1.5, `tilt ${tilt}°, ${by}° in ${secs} s: ${worst(run).toFixed(2)}° off at worst`)
  }
})

test('turning the phone in your hand, at the tilts you hold it: the bottle turns back across the screen', () => {
  for (const [tilt, by] of [[0, 60], [45, 45], [60, -60], [80, 90], [90, 45]]) {
    const run = simulate((t) => pose(200, tilt, by * ease(t, 0.5, 0.6)), 3)
    assert.ok(worst(run) < 1.5, `tilt ${tilt}°, turned ${by}°: ${worst(run).toFixed(2)}° off at worst`)
    assert.ok(Math.abs(run.at(-1).err) < 0.5, `tilt ${tilt}°, turned ${by}°: ended ${run.at(-1).err.toFixed(2)}° off`)
  }
})

test('all of it at once, with a wobbly hand', () => {
  const path = (t) => pose(300 + 140 * ease(t, 0.3, 1.4) + 4 * Math.sin(9 * t), 55 + 18 * Math.sin(2.1 * t), 35 * Math.sin(1.3 * t) + 3 * Math.sin(11 * t))
  const run = simulate(path, 4)
  assert.ok(worst(run) < 2, `${worst(run).toFixed(2)}° off at worst`)
})

test('when the compass changes its mind, the bottle eases over to it, with no jump', () => {
  // the compass reads 8° more from t = 1 s (it recalibrated); the phone is held still
  const run = simulate(() => pose(80, 50, 0), 6, { bias: (t) => (t >= 1 ? 8 : 0) })
  let step = 0
  for (let i = 1; i < run.length; i++) step = Math.max(step, Math.abs(wrap180(run[i].err - run[i - 1].err)))
  assert.ok(step < 0.5, `moved ${step.toFixed(2)}° in one frame`)
  assert.ok(Math.abs(run.at(-1).err + 8) < 0.5, `ended ${run.at(-1).err.toFixed(2)}° off (the compass says −8)`)
})
