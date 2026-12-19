import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dialLayout, stripX, nameAt, nearestPos } from './dial.js'

const L = dialLayout([60, 40, 120, 50, 80], 20)

test('each name sits half its width and half its neighbour\'s apart, plus the gap', () => {
  assert.equal(stripX(L, 0), 0)
  assert.equal(stripX(L, 1), (60 + 40) / 2 + 20)
  assert.equal(stripX(L, 2) - stripX(L, 1), (40 + 120) / 2 + 20)
  assert.equal(stripX(L, 5) - stripX(L, 4), (80 + 60) / 2 + 20) // round the loop's end, back to the first
})

test('the strip runs on past the loop either way, always forward', () => {
  for (let p = -12; p <= 12; p += 0.37) assert.ok(stripX(L, p + 0.01) > stripX(L, p), `position ${p}`)
  assert.ok(Math.abs(stripX(L, 7) - (stripX(L, 2) + L.loop)) < 1e-9)
  assert.ok(Math.abs(stripX(L, -3) - (stripX(L, 2) - L.loop)) < 1e-9)
})

test('positions name the loop\'s names, round and round', () => {
  assert.equal(nameAt(L, 0), 0)
  assert.equal(nameAt(L, 6.4), 1)
  assert.equal(nameAt(L, -1), 4)
})

test('the dial turns the short way to a name', () => {
  assert.equal(nearestPos(L, 0, 4), -1) // one back, not four on
  assert.equal(nearestPos(L, 0, 2), 2)
  assert.equal(nearestPos(L, 12.2, 1), 11)
  assert.equal(nameAt(L, nearestPos(L, -7.6, 3)), 3)
})
