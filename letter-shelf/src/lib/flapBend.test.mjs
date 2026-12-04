import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FLAP, flapAngle, flapLagTarget, flapStrips } from './flapBend.js'
import { closeFlap, openFlap, outFlapAt, sheetCloseTimes, sheetOpenTimes, sheetOutTimes } from './sheetMotion.js'

const angles = (theta, flex = 0) => flapStrips(theta, flex, 100).map((s) => s.phi)

test('shut, the flap lies flat on the back; laid open it keeps a little of its crease, the free end flat', () => {
  assert.ok(angles(0).every((a) => a === 0))
  const open = angles(Math.PI)
  assert.ok(open[0] < Math.PI - 0.15 && open[0] > Math.PI - FLAP.memory - 1e-9, `crease ${open[0]}`)
  assert.ok(Math.PI - open.at(-1) < 0.01, `tip ${open.at(-1)}`)
  for (let i = 1; i < open.length; i++) assert.ok(open[i] >= open[i - 1] - 1e-9, 'easing out along it')
})

test('lifted half way, it arcs: the crease holds back, the free end leads, the bend toward the crease', () => {
  const half = angles(Math.PI / 2)
  assert.ok(half[0] < Math.PI / 2 - 0.25 && half.at(-1) > Math.PI / 2 + 0.1, `${half[0]} … ${half.at(-1)}`)
  for (let i = 1; i < half.length; i++) assert.ok(half[i] > half[i - 1], 'opening along it')
  // more of the turn near the crease than near the tip
  assert.ok(half[3] - half[0] > half.at(-1) - half.at(-4))
  // on average it's open as far as it's been lifted
  const strips = flapStrips(Math.PI / 2, 0, 100)
  const mean = strips.reduce((s, x) => s + x.phi * (x.s1 - x.s0), 0) / 100
  assert.ok(Math.abs(mean - Math.PI / 2) < 0.12, `mean ${mean}`)
})

test('moved quickly, the free end trails; every angle stays between shut and laid open', () => {
  const still = angles(Math.PI / 2)
  const lifting = angles(Math.PI / 2, flapLagTarget(8))
  assert.ok(lifting.at(-1) < still.at(-1), 'lifting fast, the tip lags')
  assert.ok(Math.abs(flapLagTarget(1e6)) <= FLAP.maxLag)
  for (const t of [0, 0.4, 1.2, 2, 2.8, Math.PI]) for (const f of [-0.7, 0, 0.7]) for (const a of angles(t, f)) assert.ok(a >= 0 && a <= Math.PI)
})

test('its strips run crease to tip without a gap, finer at the crease', () => {
  const s = flapStrips(1, 0, 120)
  assert.equal(s[0].s0, 0)
  assert.ok(Math.abs(s.at(-1).s1 - 120) < 1e-9)
  for (let i = 1; i < s.length; i++) assert.equal(s[i].s0, s[i - 1].s1)
  assert.ok(s[0].s1 - s[0].s0 < s.at(-1).s1 - s.at(-1).s0)
})

test('the flap by phase meets itself where one phase hands to the next', () => {
  assert.equal(openFlap(0), 0)
  assert.ok(Math.abs(openFlap(sheetOpenTimes().total) - 1) < 0.01)
  for (const f of [0, 0.3, 0.8]) {
    assert.ok(Math.abs(outFlapAt(0, f) - f) < 1e-9)
    assert.ok(Math.abs(outFlapAt(sheetOutTimes(f).total, f) - 1) < 0.01)
  }
  assert.ok(Math.abs(closeFlap(0) - 1) < 1e-9)
  assert.ok(Math.abs(closeFlap(sheetCloseTimes().total)) < 0.01)
})
