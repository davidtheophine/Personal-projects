import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Needle } from './needle.js'
import { wrapPi } from './rng.js'

const run = (n, secs, dt = 1 / 240) => {
  for (let t = 0; t < secs; t += dt) n.step(dt)
}

test('tracks a target along the shortest arc', () => {
  const n = new Needle()
  n.snap((350 * Math.PI) / 180)
  n.setTarget((10 * Math.PI) / 180)
  let maxBack = 0
  for (let t = 0; t < 3; t += 1 / 240) {
    n.step(1 / 240)
    maxBack = Math.min(maxBack, n.vel)
  }
  assert.ok(Math.abs(wrapPi(n.angle - n.target)) < 0.01, 'settles on the target')
  assert.ok(maxBack > -0.05, 'never turns the long way round')
})

test('settles within a second with at most a small overshoot', () => {
  const n = new Needle()
  n.snap(0)
  n.setTarget(Math.PI / 2)
  let peak = 0
  for (let t = 0; t < 1.6; t += 1 / 240) {
    n.step(1 / 240)
    peak = Math.max(peak, n.angle)
  }
  assert.ok(peak < Math.PI / 2 + 0.12, `overshoot ${peak - Math.PI / 2}`)
  assert.ok(Math.abs(n.angle - Math.PI / 2) < 0.02)
})

test('a spin turns about the set number of turns, ticks every 45° and lands on the target', () => {
  const n = new Needle()
  const target = 1.1
  n.snap(target)
  let ticks = 0
  let landed = 0
  n.on('tick', () => ticks++)
  n.on('land', () => landed++)
  const start = n.angle
  n.spin(2)
  const from = n.angle
  run(n, 5)
  assert.equal(landed, 1, 'lands exactly once')
  assert.ok(Math.abs(wrapPi(n.angle - target)) < 0.03, 'on the bearing')
  const turned = n.angle - from
  assert.ok(turned > 1.6 * Math.PI * 2 && turned < 2.4 * Math.PI * 2, `turned ${turned / (2 * Math.PI)} turns`)
  assert.ok(ticks >= 12 && ticks <= 20, `ticks ${ticks}`)
  void start
})

test('acceleration is reported and finite', () => {
  const n = new Needle()
  n.setTarget(2)
  n.step(1 / 240)
  assert.ok(Number.isFinite(n.acc) && n.acc > 0)
})

test('searching turns steadily without ticking, then lands on the bearing without a jump', () => {
  const n = new Needle()
  let ticks = 0
  let landed = 0
  n.on('tick', () => ticks++)
  n.on('land', () => landed++)
  n.snap(0)
  n.search()
  for (let t = 0; t < 3; t += 1 / 240) n.step(1 / 240)
  assert.equal(ticks, 0, 'no ticks while searching')
  assert.ok(n.vel > 4, `turning: ${n.vel}`)
  const before = n.angle
  n.setTarget(2.2)
  n.spin(2)
  assert.equal(n.angle, before, 'no jump when it starts landing')
  for (let t = 0; t < 8; t += 1 / 240) n.step(1 / 240)
  assert.equal(landed, 1)
  assert.ok(Math.abs(wrapPi(n.angle - 2.2)) < 0.03, `landed at ${wrapPi(n.angle)}`)
  assert.ok(ticks > 4, 'the landing spin ticks')
})

test('settle: out of a slow search it eases onto the bearing, the way it was turning, and lands', () => {
  const n = new Needle()
  n.snap(0)
  n.setTarget(2.4)
  n.search(1.6)
  for (let i = 0; i < 240; i++) n.step(1 / 240) // a second of searching
  const startAngle = n.angle
  let landed = false
  n.on('land', () => (landed = true))
  n.settle()
  let maxSpeed = 0
  let back = false
  for (let i = 0; i < 240 * 4; i++) {
    n.step(1 / 240)
    maxSpeed = Math.max(maxSpeed, Math.abs(n.vel))
    if (n.vel < -0.3 && n.mode === 'settle') back = true
  }
  assert.ok(landed, 'it landed')
  assert.ok(Math.abs(wrapPi(n.angle - 2.4)) < 0.03, `ended at ${n.angle}`)
  assert.ok(maxSpeed <= 2.41, `no spin-up: ${maxSpeed}`)
  assert.ok(!back, 'it kept turning the way it was going')
  assert.ok(n.angle > startAngle)
})

test('settle: a bar far ahead is reached the short way, calmly', () => {
  const n = new Needle()
  n.snap(0)
  n.search(1.6)
  for (let i = 0; i < 240; i++) n.step(1 / 240)
  n.setTarget(wrapPi(n.angle - 1.6)) // ~0.75 of a turn ahead going forward: come back instead
  let landed = false
  n.on('land', () => (landed = true))
  n.settle()
  let maxSpeed = 0
  for (let i = 0; i < 240 * 5; i++) {
    n.step(1 / 240)
    maxSpeed = Math.max(maxSpeed, Math.abs(n.vel))
  }
  assert.ok(landed)
  assert.ok(Math.abs(wrapPi(n.angle - n.target)) < 0.03)
  assert.ok(maxSpeed <= 2.41, `${maxSpeed}`)
})

// the island's intro: race round while the beer pours, then wind down onto the bar
const intro = (target, { turnPhone = 0 } = {}) => {
  const n = new Needle()
  n.snap(0)
  n.search(9, 5)
  for (let i = 0; i < 240 * 1.6; i++) n.step(1 / 240) // the pour
  const r = { n, upToSpeed: n.vel, ticks: 0, landed: 0, back: false, jump: 0, peakDecel: 0, t: 0, landedAt: null, gaps: [] }
  let lastTick = 0
  n.on('tick', () => {
    r.ticks++
    r.gaps.push(r.t - lastTick)
    lastTick = r.t
  })
  n.on('land', () => {
    r.landed++
    r.landedAt ??= r.t
  })
  n.setTarget(target)
  const before = n.angle
  n.windDown(1.5, 2.4)
  r.startJump = Math.abs(n.angle - before)
  let last = n.angle
  let lastV = n.vel
  for (; r.t < 7; r.t += 1 / 240) {
    // the phone turning meanwhile moves the bearing (radians per second)
    const turning = turnPhone && r.t < 1.5 ? turnPhone / 240 : 0
    if (turning) n.setTarget(n.target + turning)
    n.step(1 / 240)
    const d = n.angle - last - turning
    r.jump = Math.max(r.jump, Math.abs(n.angle - last))
    if (n.mode === 'spin' && d < -1e-9) r.back = true
    r.peakDecel = Math.max(r.peakDecel, (lastV - n.vel) * 240)
    last = n.angle
    lastV = n.vel
  }
  r.err = Math.abs(wrapPi(n.angle - n.target))
  return r
}

test('the intro: a fast search winds down onto the bearing like a spun bottle, from any bearing', () => {
  for (const target of [0, 0.4, 1.5, 2.9, -2.9, -1.2, -0.05, 3.1]) {
    const r = intro(target)
    assert.ok(r.upToSpeed > 8.5, `up to speed: ${r.upToSpeed}`)
    assert.ok(r.startJump < 1e-9, 'it starts winding down where it is')
    assert.equal(r.landed, 1, `${target}: it landed once`)
    assert.ok(r.err < 0.02, `${target}: ended ${r.err} rad off`)
    assert.ok(r.landedAt > 1.4 && r.landedAt < 3.2, `${target}: landed after ${r.landedAt?.toFixed(2)} s`)
    assert.ok(!r.back, `${target}: it never turns back while winding down`)
    assert.ok(r.jump < 9.5 / 240, `${target}: a jump of ${r.jump} rad in one step`)
    assert.ok(r.peakDecel < 16, `${target}: braked at ${r.peakDecel.toFixed(1)} rad/s²`)
    assert.ok(r.ticks >= 7, `${target}: ${r.ticks} ticks`)
    // the ticks slow down with it
    assert.ok(r.gaps.at(-1) > 2.2 * r.gaps[1], `${target}: ticks ${r.gaps[1].toFixed(3)} → ${r.gaps.at(-1).toFixed(3)} s apart`)
  }
})

test('the wind-down holds on to the bar while the phone turns under it', () => {
  const r = intro(1.0, { turnPhone: -0.8 })
  assert.equal(r.landed, 1)
  assert.ok(r.err < 0.03, `ended ${r.err} rad off`)
})

test('windDown on a needle that is not turning just settles', () => {
  const n = new Needle()
  n.snap(0.3)
  n.setTarget(1.4)
  n.windDown(1.3, 2.4)
  assert.equal(n.mode, 'settle')
  run(n, 3)
  assert.ok(Math.abs(wrapPi(n.angle - 1.4)) < 0.02)
})

// The phone turning under the bottle: the host passes the turn (from the gyro) as `carry`, and the
// needle turns back across the screen by it at once, holding its direction in the world. Before
// 2026-12-16 the spring chased every turn of the phone: ~40° behind at 90°/s, 0.6 s to catch up.
const turnUnder = (n, { rate = Math.PI / 2, secs = 1, fps = 60 } = {}) => {
  let worst = 0
  for (let i = 0; i < secs * fps; i++) {
    const carry = -rate / fps // the phone turned clockwise: everything moves anticlockwise on the screen
    n.setTarget(wrapPi(n.target + carry), carry)
    for (let k = 0; k < 240 / fps; k++) n.step(1 / 240)
    worst = Math.max(worst, Math.abs(wrapPi(n.angle - n.target)))
  }
  return worst
}

test('carried by the phone turning under it, it holds its direction in the world: no lag', () => {
  const n = new Needle()
  n.snap(0.7)
  const worst = turnUnder(n)
  assert.ok(worst < 1e-9, `${worst} rad behind`)
  assert.ok(Math.abs(n.vel) < 1e-9, 'and it never moved in the world, so the beer felt no spin')
})

test('a carried needle still swings to a new bar on its spring', () => {
  const n = new Needle()
  n.snap(0)
  n.setTarget(1.2, 0) // the next page: a new bearing, no turn of the phone
  run(n, 0.1)
  assert.ok(n.angle > 0.05 && n.angle < 1.0, `swinging: ${n.angle}`)
  run(n, 2)
  assert.ok(Math.abs(n.angle - 1.2) < 0.01)
})

test('settle: its goal is carried too, so it lands on the bar, not where the bar was', () => {
  const n = new Needle()
  n.snap(0.2)
  n.setTarget(1.6)
  n.settle()
  turnUnder(n, { rate: 0.8, secs: 0.8 })
  run(n, 3)
  assert.ok(Math.abs(wrapPi(n.angle - n.target)) < 0.02, `${wrapPi(n.angle - n.target)} off`)
})

test('the wind-down is not carried twice (it follows the bar itself)', () => {
  const n = new Needle()
  n.snap(0)
  n.search(9, 5)
  run(n, 1.6)
  n.setTarget(1.0)
  n.windDown(1.5, 2.4)
  let landed = 0
  n.on('land', () => landed++)
  for (let t = 0; t < 6; t += 1 / 60) {
    const carry = t < 1.5 ? -0.8 / 60 : 0
    n.setTarget(n.target + carry, carry)
    for (let k = 0; k < 4; k++) n.step(1 / 240)
  }
  assert.equal(landed, 1)
  assert.ok(Math.abs(wrapPi(n.angle - n.target)) < 0.03, `${wrapPi(n.angle - n.target)} off`)
})

test('it remembers the last carry, so the host can tell a still phone from a turning one', () => {
  const n = new Needle()
  n.setTarget(0.5, 0.01)
  assert.equal(n.lastCarry, 0.01)
  n.setTarget(0.5)
  assert.equal(n.lastCarry, 0)
})
