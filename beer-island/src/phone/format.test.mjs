import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distanceText, needleTarget, turnCarry, walkLine, walkMinutes, wrapPi } from './format.js'

test('distances read like the island copy', () => {
  assert.equal(distanceText(260), '260 m')
  assert.equal(distanceText(263), '260 m')
  assert.equal(distanceText(47), '45 m')
  assert.equal(distanceText(2), '5 m')
  assert.equal(distanceText(999), '1.0 km')
  assert.equal(distanceText(1240), '1.2 km')
  assert.equal(distanceText(12400), '12 km')
  assert.equal(distanceText(NaN), '')
})

test('walk minutes at 5 km/h', () => {
  assert.equal(walkMinutes(260), 3)
  assert.equal(walkMinutes(10), 1)
  assert.equal(walkMinutes(1200), 14)
  assert.equal(walkLine(260), '260 m · 3 min walk')
})

test('the needle is the bearing relative to the heading, clockwise, wrapped', () => {
  const deg = (r) => Math.round((r * 180) / Math.PI)
  assert.equal(deg(needleTarget(40, 0)), 40)
  assert.equal(deg(needleTarget(40, 90)), -50)
  assert.equal(deg(needleTarget(10, 350)), 20)
  assert.equal(deg(needleTarget(350, 10)), -20)
  assert.equal(deg(needleTarget(40, null)), 40)
  assert.ok(Math.abs(wrapPi(3 * Math.PI) - Math.PI) < 1e-9)
})

test('the needle is carried against the turn of the phone, the short way, and not at all without one', () => {
  const deg = (r) => Math.round((r * 180) / Math.PI * 1e6) / 1e6
  assert.equal(deg(turnCarry(10, 25)), -15) // the phone turned 15° clockwise: the bottle turns back 15°
  assert.equal(deg(turnCarry(25, 10)), 15)
  assert.equal(deg(turnCarry(350, 370)), -20)
  assert.equal(deg(turnCarry(0, 350)), 10) // a cumulative turn that wrapped: the short way
  assert.equal(turnCarry(null, 20), 0)
  assert.equal(turnCarry(20, null), 0)
  assert.equal(turnCarry(undefined, undefined), 0)
})
